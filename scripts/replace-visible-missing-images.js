
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

const updates = [
  {
    sku: "C5AS0UAR#ABA",
    oldUrl:
      "https://distritech.com/cdn/shop/files/C5AS0UARABA-4_b895df1d-f0be-4e5f-b957-fd17f0e7a289_%7Bwidth%7Dx.jpg?v=1797698014",
    newUrl:
      "https://hp.widen.net/content/0ctxdo48uz/webp/0ctxdo48uz.png?color=ffffff00&dpi=72&w=573"
  },
  {
    sku: "LDC15250-5434BLK-PUS",
    oldUrl:
      "https://gs-com.bz/cdn/shop/files/LDC15250-5315BLK_1.png?v=1771878030",
    newUrl:
      "https://laptopg7.com.vn/upload/product/777327713228.jpg"
  }
];

async function main() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI missing from .env.local");
  }

  const mappingPath = path.join(
    process.cwd(),
    "data",
    "product-image-updates.json"
  );

  let connected = false;

  try {
    const mapping = JSON.parse(
      fs.readFileSync(mappingPath, "utf8")
    );

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    // Verify BOTH products before making any changes.
    const verified = [];

    for (const item of updates) {
      const product = await collection.findOne({
        sku: item.sku
      });

      if (
        !product ||
        !Array.isArray(product.images) ||
        !product.images.includes(item.oldUrl)
      ) {
        throw new Error(
          `Database verification failed for ${item.sku}. No changes made.`
        );
      }

      const mappingEntry = mapping.products.find(
        (p) =>
          p.sku === item.sku &&
          Array.isArray(p.images) &&
          p.images.includes(item.oldUrl)
      );

      if (!mappingEntry) {
        throw new Error(
          `Mapping verification failed for ${item.sku}. No changes made.`
        );
      }

      verified.push({
        item,
        product,
        mappingEntry
      });
    }

    const backupPath =
      mappingPath +
      "." +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".backup";

    fs.copyFileSync(mappingPath, backupPath);

    for (const { item, product, mappingEntry } of verified) {
      const newImages = product.images.map(
        (url) =>
          url === item.oldUrl ? item.newUrl : url
      );

      const result = await collection.updateOne(
        { _id: product._id },
        { $set: { images: newImages } }
      );

      if (result.modifiedCount !== 1) {
        throw new Error(
          `Database update not confirmed for ${item.sku}.`
        );
      }

      mappingEntry.images = mappingEntry.images.map(
        (url) =>
          url === item.oldUrl ? item.newUrl : url
      );

      console.log("\nIMAGE REPLACED:", product.name);
      console.log("SKU:", item.sku);
      console.log("NEW IMAGE:", item.newUrl);
    }

    fs.writeFileSync(
      mappingPath,
      JSON.stringify(mapping, null, 2),
      "utf8"
    );

    console.log("\n================================");
    console.log("TWO IMAGE REPLACEMENTS COMPLETED");
    console.log("Backup:", backupPath);
    console.log("No prices or product details changed.");
    console.log("================================");

  } catch (error) {
    console.error("\nREPLACEMENT ERROR:", error.message);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
