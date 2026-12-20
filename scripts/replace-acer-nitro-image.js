
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

const sku = "NH.U5EAA.005";

const oldUrl =
  "https://owp.klarna.com/product/1280x1280/3240610331/Acer-Nitro-V-16-WUXGA-IPS-Gaming-Laptop.jpg?ph=true";

const newUrl =
  "https://cdn.ya.ua/uploads/variations/noutbuk-16-acer-nitro-v-16-anv16-i31-70wa-nhu5eaa005-ipsintel-core-7-240h16gbf512nvidia-geforce-rtx-5060win11black1.webp";

async function replaceImage() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from .env.local");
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

    const mappingProduct = mapping.products.find(
      (item) => item.sku === sku
    );

    if (
      !mappingProduct ||
      !Array.isArray(mappingProduct.images) ||
      !mappingProduct.images.includes(oldUrl)
    ) {
      throw new Error(
        "Old image URL not found in mapping. No changes made."
      );
    }

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    const product = await collection.findOne({ sku });

    if (!product) {
      throw new Error("Product not found: " + sku);
    }

    const currentImages = Array.isArray(product.images)
      ? product.images
      : [];

    const hasOldImage =
      currentImages.includes(oldUrl) ||
      product.image === oldUrl;

    if (!hasOldImage) {
      throw new Error(
        "Database image does not match old URL. No changes made."
      );
    }

    const updateFields = {};

    if (currentImages.includes(oldUrl)) {
      updateFields.images = currentImages.map((url) =>
        url === oldUrl ? newUrl : url
      );
    }

    if (product.image === oldUrl) {
      updateFields.image = newUrl;
    }

    const result = await collection.updateOne(
      { _id: product._id },
      { $set: updateFields }
    );

    if (result.modifiedCount !== 1) {
      throw new Error("Database update was not confirmed.");
    }

    mappingProduct.images = mappingProduct.images.map(
      (url) => url === oldUrl ? newUrl : url
    );

    const backupPath =
      mappingPath + "." +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".backup";

    fs.copyFileSync(mappingPath, backupPath);

    fs.writeFileSync(
      mappingPath,
      JSON.stringify(mapping, null, 2),
      "utf8"
    );

    console.log("IMAGE REPLACED:", product.name);
    console.log("SKU:", sku);
    console.log("Mapping file updated.");
    console.log("Backup created:", backupPath);

  } catch (error) {
    console.error("IMAGE REPLACEMENT FAILED:", error);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

replaceImage();
