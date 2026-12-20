
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const skus = [
  "G615JMR-AS74",
  "F0JX0008US",
  "83SKX000R1-R",
  "C5AS0UAR#ABA",
  "S03-0933WB-R"
];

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

  const mapping = JSON.parse(
    fs.readFileSync(mappingPath, "utf8")
  );

  await mongoose.connect(uri);

  try {
    const collection =
      mongoose.connection.collection("products");

    for (const sku of skus) {
      console.log("\n================================");
      console.log("SKU:", sku);
      console.log("================================");

      const products = await collection
        .find({ sku })
        .toArray();

      console.log("Database records:", products.length);

      for (const product of products) {
        console.log("Product name:", product.name);
        console.log("Database fields:", Object.keys(product));

        console.log(
          "images:",
          JSON.stringify(product.images ?? null, null, 2)
        );

        console.log(
          "image:",
          JSON.stringify(product.image ?? null)
        );

        console.log(
          "imageUrl:",
          JSON.stringify(product.imageUrl ?? null)
        );
      }

      const entries = mapping.products.filter(
        (product) => product.sku === sku
      );

      console.log("\nMapping entries:", entries.length);

      for (const entry of entries) {
        console.log(JSON.stringify(entry, null, 2));
      }
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("INSPECTION FAILED:", error);
});
