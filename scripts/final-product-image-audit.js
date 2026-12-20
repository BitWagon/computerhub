
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;
const CONCURRENCY = 5;
const TIMEOUT_MS = 12000;

async function checkImageUrl(url) {
  if (typeof url !== "string" || !url.trim()) {
    return { status: "INVALID", detail: "Empty image URL" };
  }

  try {
    const parsed = new URL(url);

    if (!["http:", "https:"].includes(parsed.protocol)) {
      return { status: "INVALID", detail: "Unsupported URL protocol" };
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Range: "bytes=0-1023",
        "User-Agent": "Mozilla/5.0 ComputerHubImageAudit/1.0"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });

    const statusCode = response.status;
    const contentType =
      response.headers.get("content-type") || "";

    if (response.body) {
      await response.body.cancel().catch(() => {});
    }

    if (statusCode === 404 || statusCode === 410) {
      return {
        status: "BROKEN",
        httpStatus: statusCode,
        detail: "Image not found"
      };
    }

    if (statusCode === 403 || statusCode === 401) {
      return {
        status: "BLOCKED",
        httpStatus: statusCode,
        detail: "Website blocked the checker"
      };
    }

    if (!response.ok) {
      return {
        status: "REVIEW",
        httpStatus: statusCode,
        detail: "Unexpected HTTP response"
      };
    }

    if (
      contentType.toLowerCase().includes("image/") ||
      contentType.toLowerCase().includes("octet-stream")
    ) {
      return {
        status: "OK",
        httpStatus: statusCode,
        contentType
      };
    }

    return {
      status: "REVIEW",
      httpStatus: statusCode,
      contentType,
      detail: "Server did not confirm an image file"
    };

  } catch (error) {
    return {
      status: "ERROR",
      detail: error.name === "TimeoutError"
        ? "Request timed out"
        : error.message
    };
  }
}

async function runWithLimit(items, limit, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= items.length) return;

      results[index] = await callback(items[index]);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(limit, items.length) },
      () => worker()
    )
  );

  return results;
}

async function main() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI missing from .env.local");
  }

  let connected = false;

  try {
    console.log("\n======================================");
    console.log("COMPUTERHUB FINAL PRODUCT IMAGE AUDIT");
    console.log("======================================\n");

    await mongoose.connect(MONGODB_URI);
    connected = true;

    const collection =
      mongoose.connection.collection("products");

    const products = await collection.find(
      {},
      {
        projection: {
          name: 1,
          sku: 1,
          images: 1
        }
      }
    ).toArray();

    const mappingPath = path.join(
      process.cwd(),
      "data",
      "product-image-updates.json"
    );

    let mappingProducts = [];

    if (fs.existsSync(mappingPath)) {
      const mapping = JSON.parse(
        fs.readFileSync(mappingPath, "utf8")
      );

      mappingProducts = Array.isArray(mapping.products)
        ? mapping.products
        : [];
    }

    const mappingBySku = new Map();

    for (const entry of mappingProducts) {
      if (!entry.sku) continue;

      if (!mappingBySku.has(entry.sku)) {
        mappingBySku.set(entry.sku, []);
      }

      mappingBySku.get(entry.sku).push(entry);
    }

    const skuCounts = new Map();

    for (const product of products) {
      const sku = product.sku || "(NO SKU)";
      skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
    }

    const duplicateDatabaseSkus = [...skuCounts.entries()]
      .filter(([sku, count]) => count > 1)
      .map(([sku, count]) => ({ sku, count }));

    const productResults = products.map((product) => {
      const images = Array.isArray(product.images)
        ? [...new Set(
            product.images.filter(
              (url) => typeof url === "string" && url.trim()
            )
          )]
        : [];

      const mappingEntries =
        mappingBySku.get(product.sku) || [];

      const mappingImages = [
        ...new Set(
          mappingEntries.flatMap((entry) =>
            Array.isArray(entry.images) ? entry.images : []
          )
        )
      ];

      return {
        name: product.name || "Unnamed product",
        sku: product.sku || null,
        databaseRecordId: String(product._id),
        imageCount: images.length,
        images,
        mappingEntryCount: mappingEntries.length,
        mappingImages,
        mappingMismatch:
          mappingEntries.length > 0 &&
          (
            images.some((url) => !mappingImages.includes(url)) ||
            mappingImages.some((url) => !images.includes(url))
          ),
        urlResults: []
      };
    });

    const imageTasks = [];

    for (let p = 0; p < productResults.length; p++) {
      for (const url of productResults[p].images) {
        imageTasks.push({ productIndex: p, url });
      }
    }

    console.log("Products found:", products.length);
    console.log("Image URLs found:", imageTasks.length);
    console.log("Checking image URLs...\n");

    const checkedImages = await runWithLimit(
      imageTasks,
      CONCURRENCY,
      async (task) => {
        const result = await checkImageUrl(task.url);

        return {
          productIndex: task.productIndex,
          url: task.url,
          ...result
        };
      }
    );

    for (const result of checkedImages) {
      productResults[result.productIndex].urlResults.push({
        url: result.url,
        status: result.status,
        httpStatus: result.httpStatus || null,
        contentType: result.contentType || null,
        detail: result.detail || null
      });
    }

    const missingImages = productResults.filter(
      (p) => p.imageCount === 0
    );

    const productsWithImages = productResults.filter(
      (p) => p.imageCount > 0
    );

    const brokenImages = checkedImages.filter(
      (r) => r.status === "BROKEN"
    );

    const blockedImages = checkedImages.filter(
      (r) => r.status === "BLOCKED"
    );

    const reviewImages = checkedImages.filter(
      (r) => ["REVIEW", "ERROR", "INVALID"].includes(r.status)
    );

    const mappingMismatches = productResults.filter(
      (p) => p.mappingMismatch
    );

    const duplicateMappingSkus = [...mappingBySku.entries()]
      .filter(([sku, entries]) => entries.length > 1)
      .map(([sku, entries]) => ({
        sku,
        entryCount: entries.length
      }));

    const productsWithoutMapping = productResults.filter(
      (p) => p.mappingEntryCount === 0
    );

    const report = {
      generatedAt: new Date().toISOString(),
      auditType: "READ ONLY - NO DATABASE CHANGES",
      totalProducts: products.length,
      productsWithImages: productsWithImages.length,
      productsMissingImages: missingImages.length,
      totalImageUrls: imageTasks.length,
      imageUrlsOK: checkedImages.filter(
        (r) => r.status === "OK"
      ).length,
      brokenImageUrls: brokenImages.length,
      blockedImageUrls: blockedImages.length,
      reviewImageUrls: reviewImages.length,
      duplicateDatabaseSkus,
      duplicateMappingSkus,
      mappingMismatches,
      productsWithoutMapping,
      missingImages,
      brokenImages,
      blockedImages,
      reviewImages,
      products: productResults
    };

    const reportPath = path.join(
      process.cwd(),
      "data",
      "final-product-image-audit.json"
    );

    fs.mkdirSync(path.dirname(reportPath), {
      recursive: true
    });

    fs.writeFileSync(
      reportPath,
      JSON.stringify(report, null, 2),
      "utf8"
    );

    console.log("\n========== FINAL AUDIT SUMMARY ==========");
    console.log("Total products:", report.totalProducts);
    console.log("Products with images:", report.productsWithImages);
    console.log("Products missing images:", report.productsMissingImages);
    console.log("Total image URLs:", report.totalImageUrls);
    console.log("Image URLs OK:", report.imageUrlsOK);
    console.log("Broken URLs (404/410):", report.brokenImageUrls);
    console.log("Blocked URLs (403/401):", report.blockedImageUrls);
    console.log("Other URLs needing review:", report.reviewImageUrls);
    console.log("Duplicate database SKUs:", duplicateDatabaseSkus.length);
    console.log("Duplicate mapping SKUs:", duplicateMappingSkus.length);
    console.log("Mapping mismatches:", mappingMismatches.length);
    console.log("Products without mapping:", productsWithoutMapping.length);

    if (missingImages.length) {
      console.log("\nPRODUCTS MISSING IMAGES:");

      for (const p of missingImages) {
        console.log("-", p.sku, "|", p.name);
      }
    }

    if (brokenImages.length) {
      console.log("\nBROKEN IMAGE URLS:");

      for (const p of brokenImages) {
        console.log("-", p.url, "| SKU:", productResults[p.productIndex].sku);
      }
    }

    console.log("\nFull report saved:");
    console.log(reportPath);

    console.log("\nNO DATABASE OR PRODUCT DATA WAS MODIFIED.");

  } catch (error) {
    console.error("\nAUDIT FAILED:", error.message);
  } finally {
    if (connected) {
      await mongoose.disconnect();
    }
  }
}

main();
