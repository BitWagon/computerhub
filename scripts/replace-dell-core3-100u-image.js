
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const SKU = "LDC15250-3876BLK-PUS-R";

const OLD_URL =
  "https://longbinh.com.vn/images/detailed/123/Laptop_DELL_15_DC15250_-_Core_3_100U_-_longbinh.com.vn9.jpg";

const NEW_URL =
  "https://www.cecomsa.com/web/image/product.template/103343/image_1920?unique=d4214e1";

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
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
      throw new Error("Exact Dell mapping not found. No changes made.");
    }

    await mongoose.connect(uri);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    const product = await collection.findOne({ sku: SKU });

    if (
      !product ||
      !Array.isArray(product.images) ||
      !product.images.includes(OLD_URL)
    ) {
      throw new Error("Exact Dell database image not found. No changes made.");
    }

    const backupPath =
      mappingPath +
      "." +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".backup";

    fs.copyFileSync(mappingPath, backupPath);

    const newImages = product.images.map(
      (url) => url === OLD_URL ? NEW_URL : url
    );

    const result = await collection.updateOne(
      { _id: product._id },
      { $set: { images: newImages } }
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

    console.log("\nCORRECT DELL CORE 3 IMAGE REPLACED!");
    console.log("Product:", product.name);
    console.log("SKU:", SKU);
    console.log("New image:", NEW_URL);
    console.log("Backup:", backupPath);

  } catch (error) {
    console.error("\nERROR:", error.message);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
