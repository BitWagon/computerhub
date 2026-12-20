
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const SKU = "F0JX0008US";

const OLD_URL =
  "https://www.ronis.hr/Documents/Products/2680661/318223_A0D8d1k3v030F1n778S1u9V4W243W6o1.jpg";

const NEW_URL =
  "https://c1.neweggimages.com/productimage/nb640/AA0SD2612171AMBOLC6.jpg";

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
      throw new Error("Old Lenovo mapping not found. No changes made.");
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
      throw new Error("Old Lenovo database image not found. No changes made.");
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

    console.log("\nLENOVO IMAGE REPLACED SUCCESSFULLY!");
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
