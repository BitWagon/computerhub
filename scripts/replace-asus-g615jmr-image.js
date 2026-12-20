
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

const SKU = "G615JMR-AS74";

const OLD_URL =
  "https://redstore.am/uploads/shop/products/large/b7f61ce3990648cc02f2c266c8d864cd.jpg";

const NEW_URL =
  "https://bigmag.ua/image/cache/catalog/new/Wind/ASUS%20ROG%20Strix%20G16%20G615JMR%20%28G615JMR-AS74%29/5-2000x2000.jpg";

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

    const entry = mapping.products.find(
      (p) =>
        p.sku === SKU &&
        Array.isArray(p.images) &&
        p.images.includes(OLD_URL)
    );

    if (!entry) {
      throw new Error(
        "Old ASUS image not found in mapping. No changes made."
      );
    }

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    const product = await collection.findOne({ sku: SKU });

    if (
      !product ||
      !Array.isArray(product.images) ||
      !product.images.includes(OLD_URL)
    ) {
      throw new Error(
        "Old ASUS image not found in database. No changes made."
      );
    }

    const backupPath =
      mappingPath +
      "." +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".backup";

    fs.copyFileSync(mappingPath, backupPath);

    const updatedImages = product.images.map(
      (url) => url === OLD_URL ? NEW_URL : url
    );

    const result = await collection.updateOne(
      { _id: product._id },
      { $set: { images: updatedImages } }
    );

    if (result.modifiedCount !== 1) {
      throw new Error("Database update was not confirmed.");
    }

    entry.images = entry.images.map(
      (url) => url === OLD_URL ? NEW_URL : url
    );

    fs.writeFileSync(
      mappingPath,
      JSON.stringify(mapping, null, 2),
      "utf8"
    );

    console.log("\nASUS IMAGE REPLACED SUCCESSFULLY!");
    console.log("Product:", product.name);
    console.log("SKU:", SKU);
    console.log("New image:", NEW_URL);
    console.log("Backup:", backupPath);

  } catch (error) {
    console.error("\nREPLACEMENT FAILED:", error.message);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
