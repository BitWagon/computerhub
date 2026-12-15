
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!uri) {
  throw new Error("Set MONGODB_URI in your .env file first.");
}

const file = path.join(
  process.cwd(),
  "data",
  "hubx-price-updates.json"
);

const data = JSON.parse(fs.readFileSync(file, "utf8"));

await mongoose.connect(uri);

const collection = mongoose.connection.collection("products");

let matched = 0;

for (const item of data.updates) {
  const escapedSku = item.sku.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const doc = await collection.findOne({
    sku: new RegExp(`^${escapedSku}$`, "i")
  });

  if (!doc) {
    console.log(`NOT FOUND: ${item.sku}`);
    continue;
  }

  matched++;

  console.log(
    `${apply ? "UPDATE" : "DRY RUN"}: ${item.sku} | $${item.hubxBasePrice} + 35% = $${item.websitePrice}`
  );

  if (apply) {
    await collection.updateOne(
      { _id: doc._id },
      { $set: { price: item.websitePrice } }
    );
  }
}

console.log(
  `\nMatched ${matched} of ${data.updates.length} update rows.`
);

console.log(
  apply
    ? "Price updates applied."
    : "No database changes made. Re-run with --apply only when you approve."
);

await mongoose.disconnect();
