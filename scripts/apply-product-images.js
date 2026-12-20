
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

async function applyProductImages() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is missing from .env.local");
  }

  try {
    const filePath = path.join(
      process.cwd(),
      "data",
      "product-image-updates.json"
    );

    const file = JSON.parse(
      fs.readFileSync(filePath, "utf8")
    );

    await mongoose.connect(MONGODB_URI);

    const collection =
      mongoose.connection.collection("products");

    let updated = 0;
    let skipped = 0;
    let notFound = 0;

    for (const item of file.products) {
      if (
        !item.sku ||
        !Array.isArray(item.images) ||
        item.images.length === 0
      ) {
        console.log("Invalid mapping:", item.sku);
        skipped++;
        continue;
      }

      const validImages = item.images.filter((url) => {
        try {
          const parsed = new URL(url);
          return (
            ["http:", "https:"].includes(parsed.protocol)
          );
        } catch {
          return false;
        }
      });

      if (validImages.length === 0) {
        console.log("Invalid image URL:", item.sku);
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

      const existingImages = Array.isArray(product.images)
        ? product.images.filter(Boolean)
        : [];

      if (
        existingImages.length > 0 ||
        (typeof product.image === "string" &&
          product.image.trim())
      ) {
        console.log("Already has images:", product.name);
        skipped++;
        continue;
      }

      await collection.updateOne(
        {
          _id: product._id,
          $or: [
            { images: { $exists: false } },
            { images: { $size: 0 } },
            { images: null }
          ]
        },
        {
          $set: {
            images: validImages
          }
        }
      );

      console.log("IMAGE ADDED:", product.name);
      updated++;
    }

    console.log("\n========== IMAGE UPDATE SUMMARY ==========");
    console.log("Successfully updated:", updated);
    console.log("Skipped:", skipped);
    console.log("Not found:", notFound);
    console.log("==========================================");

  } catch (error) {
    console.error("IMAGE UPDATE FAILED:", error);
  } finally {
    await mongoose.disconnect();
  }
}

applyProductImages();
