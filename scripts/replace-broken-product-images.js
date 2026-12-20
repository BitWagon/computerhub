
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

const replacements = [
  {
    sku: "21QL0013US",
    oldUrl:
      "https://media.spdigital.cl/thumbnails/products/1772479762842-a336e25e2c220da81827d0e68b18a2cfb5e05fc3_77161a74_c7261375_thu.jpg",
    newUrl:
      "https://www.buykingston.co.uk/assets/public/product_images/lenovo-thinkpad-p14s-gen-6-amd_500x500_ga1_761ae7ed5891b79b46a7a2dbf8e7f54cd13a6741.jpg"
  },
  {
    sku: "F1404VAP-QB52-WH",
    oldUrl:
      "https://bestshop.com.py/img/1000x1000/products/599107118/notebook-asus-vivobook-14-f1404vap-qb52-wh-core-5-8-512gb-dreamy-white-cover-c.jpg",
    newUrl:
      "https://horizonplay.fbitsstatic.net/img/p/notebook-asus-vivobook-14-intel-core-5-120u-8gb-512gb-ssd-14-windows-11-f1404vap-qb52wh-branco-244477/441340-3.jpg?h=670&v=202609291310&w=670"
  }
];

async function replaceBrokenImages() {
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

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    let updated = 0;
    let skipped = 0;
    let notFound = 0;

    for (const item of replacements) {
      const mappingProduct = mapping.products.find(
        (p) => p.sku === item.sku
      );

      if (
        !mappingProduct ||
        !Array.isArray(mappingProduct.images) ||
        !mappingProduct.images.includes(item.oldUrl)
      ) {
        console.log("Mapping does not match; skipped:", item.sku);
        skipped++;
        continue;
      }

      const product = await collection.findOne({
        sku: item.sku
      });

      if (!product) {
        console.log("Product not found:", item.sku);
        notFound++;
        continue;
      }

      const currentImages = Array.isArray(product.images)
        ? product.images
        : [];

      const hasOldImage =
        currentImages.includes(item.oldUrl) ||
        product.image === item.oldUrl;

      if (!hasOldImage) {
        console.log(
          "Current database image does not match; skipped:",
          item.sku
        );
        skipped++;
        continue;
      }

      const updatedImages = currentImages.map((url) =>
        url === item.oldUrl ? item.newUrl : url
      );

      const updateFields = {};

      if (currentImages.includes(item.oldUrl)) {
        updateFields.images = updatedImages;
      }

      if (product.image === item.oldUrl) {
        updateFields.image = item.newUrl;
      }

      const result = await collection.updateOne(
        {
          _id: product._id
        },
        {
          $set: updateFields
        }
      );

      if (result.modifiedCount !== 1) {
        console.log("Database update not confirmed:", item.sku);
        skipped++;
        continue;
      }

      mappingProduct.images = mappingProduct.images.map(
        (url) => url === item.oldUrl ? item.newUrl : url
      );

      updated++;

      console.log("IMAGE REPLACED:", product.name);
      console.log("SKU:", item.sku);
    }

    if (updated > 0) {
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

      console.log("Mapping file updated.");
      console.log("Backup created:", backupPath);
    }

    console.log("\n========== REPLACEMENT SUMMARY ==========");
    console.log("Successfully replaced:", updated);
    console.log("Skipped:", skipped);
    console.log("Not found:", notFound);
    console.log("=========================================");

  } catch (error) {
    console.error("IMAGE REPLACEMENT FAILED:", error);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

replaceBrokenImages();
