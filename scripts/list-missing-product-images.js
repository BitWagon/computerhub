
import dotenv from "dotenv";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI was not found in .env.local");
}

async function findMissingProductImages() {
  try {
    console.log("\n====================================");
    console.log("COMPUTERHUB PRODUCT IMAGE REPORT");
    console.log("====================================\n");

    console.log("Connecting to database...");

    await mongoose.connect(MONGODB_URI);

    console.log("Database connected.\n");

    const collection = mongoose.connection.collection("products");

    const products = await collection.find(
      {},
      {
        projection: {
          _id: 1,
          name: 1,
          brand: 1,
          category: 1,
          subcategory: 1,
          sku: 1,
          description: 1,
          images: 1,
          image: 1,
          isActive: 1
        }
      }
    ).toArray();

    const missingProducts = products.filter((product) => {
      const images = Array.isArray(product.images)
        ? product.images.filter(
            (item) =>
              typeof item === "string" &&
              item.trim() !== ""
          )
        : [];

      const singleImage =
        typeof product.image === "string"
          ? product.image.trim()
          : "";

      return images.length === 0 && !singleImage;
    });

    const report = {
      generatedAt: new Date().toISOString(),
      totalProducts: products.length,
      productsMissingImages: missingProducts.length,
      productsWithImages:
        products.length - missingProducts.length,
      products: missingProducts.map((product) => ({
        id: String(product._id),
        name: product.name || "",
        brand: product.brand || "",
        category: product.category || "",
        subcategory: product.subcategory || "",
        sku: product.sku || "",
        description: product.description || "",
        isActive: product.isActive !== false
      }))
    };

    const reportPath = path.join(
      process.cwd(),
      "data",
      "missing-product-images-report.json"
    );

    fs.mkdirSync(path.dirname(reportPath), {
      recursive: true
    });

    fs.writeFileSync(
      reportPath,
      JSON.stringify(report, null, 2),
      "utf8"
    );

    console.log("TOTAL PRODUCTS:", report.totalProducts);
    console.log("PRODUCTS WITH IMAGES:", report.productsWithImages);
    console.log("PRODUCTS MISSING IMAGES:", report.productsMissingImages);

    console.log("\n------------------------------------");
    console.log("PRODUCTS MISSING IMAGES");
    console.log("------------------------------------");

    for (const product of report.products) {
      console.log("\nProduct:", product.name);
      console.log("Brand:", product.brand || "Not specified");
      console.log("Category:", product.category || "Not specified");
      console.log("SKU:", product.sku || "Not specified");
      console.log("Active:", product.isActive ? "Yes" : "No");
    }

    console.log("\n====================================");
    console.log("REPORT SAVED SUCCESSFULLY");
    console.log("====================================");
    console.log(reportPath);
    console.log("\nNo database products were changed.");

  } catch (error) {
    console.error("\nIMAGE REPORT FAILED:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

findMissingProductImages();
