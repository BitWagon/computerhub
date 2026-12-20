
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;

const LENOVO_SKU = "83SKX000R1-R";
const LENOVO_WORKING_URL =
  "https://www.laptopvip.vn/images/ab__webp/thumbnails/520/520/detailed/47/IdeaPad-Pro-5-16IPH11-CT1-05-ivl8-ct.jpeg.webp";

const LENOVO_STALE_URL =
  "https://gear-up.me/media/catalog/product/cache/dd848c0aca36bee7f9635187ec2615e8/L/N/LNN83SK001SCK_IdeaPad_Pro_5_16IPH11_CT1_05_s.jpg";

const HP_SKU = "S03-0933WB-R";

const HP_OLD_URL =
  "https://www.bscom.cz/images/0/c36afa910138edd6/2/hp-omnidesk-slim-s03-0051nc-tower-i3-14100-8gb-512gb-ssd-uhd-730-dos-2r.jpg?hash=488245943";

const HP_NEW_URL =
  "https://c1.neweggimages.com/productimage/nb640/ACBWD25092610O93H8C.jpg";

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

    const lenovoEntries = mapping.products.filter(
      (p) => p.sku === LENOVO_SKU
    );

    const lenovoWorkingEntry = lenovoEntries.find(
      (p) =>
        Array.isArray(p.images) &&
        p.images.includes(LENOVO_WORKING_URL)
    );

    const lenovoStaleEntry = lenovoEntries.find(
      (p) =>
        Array.isArray(p.images) &&
        p.images.includes(LENOVO_STALE_URL)
    );

    if (!lenovoWorkingEntry || !lenovoStaleEntry) {
      throw new Error(
        "Lenovo mapping verification failed. No changes made."
      );
    }

    const hpEntry = mapping.products.find(
      (p) =>
        p.sku === HP_SKU &&
        Array.isArray(p.images) &&
        p.images.includes(HP_OLD_URL)
    );

    if (!hpEntry) {
      throw new Error(
        "HP old image was not found in mapping. No changes made."
      );
    }

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    // Verify Lenovo database already uses the working URL.
    const lenovo = await collection.findOne({
      sku: LENOVO_SKU
    });

    if (
      !lenovo ||
      !Array.isArray(lenovo.images) ||
      !lenovo.images.includes(LENOVO_WORKING_URL)
    ) {
      throw new Error(
        "Lenovo database image verification failed. No changes made."
      );
    }

    // Verify HP database still uses the expected old URL.
    const hp = await collection.findOne({
      sku: HP_SKU
    });

    if (
      !hp ||
      !Array.isArray(hp.images) ||
      !hp.images.includes(HP_OLD_URL)
    ) {
      throw new Error(
        "HP database image verification failed. No changes made."
      );
    }

    // Backup mapping before making changes.
    const backupPath =
      mappingPath +
      "." +
      new Date().toISOString().replace(/[:.]/g, "-") +
      ".backup";

    fs.copyFileSync(mappingPath, backupPath);

    // Replace only the HP old URL.
    const hpImages = hp.images.map(
      (url) => url === HP_OLD_URL ? HP_NEW_URL : url
    );

    const hpResult = await collection.updateOne(
      { _id: hp._id },
      { $set: { images: hpImages } }
    );

    if (hpResult.modifiedCount !== 1) {
      throw new Error("HP database update was not confirmed.");
    }

    hpEntry.images = hpEntry.images.map(
      (url) => url === HP_OLD_URL ? HP_NEW_URL : url
    );

    // Remove only the stale Lenovo mapping entry.
    // Keep the working Lenovo entry and database image.
    mapping.products = mapping.products.filter(
      (p) =>
        !(
          p.sku === LENOVO_SKU &&
          Array.isArray(p.images) &&
          p.images.includes(LENOVO_STALE_URL)
        )
    );

    fs.writeFileSync(
      mappingPath,
      JSON.stringify(mapping, null, 2),
      "utf8"
    );

    console.log("\nHP IMAGE REPLACED:", hp.name);
    console.log("HP SKU:", HP_SKU);

    console.log("\nLENOVO WORKING IMAGE PRESERVED.");
    console.log("Lenovo SKU:", LENOVO_SKU);
    console.log("Stale duplicate mapping entry removed.");

    console.log("\nMAPPING FILE UPDATED.");
    console.log("Backup created:", backupPath);

  } catch (error) {
    console.error(
      "\nREPAIR FAILED:",
      error.message
    );
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
