
const fs = require("fs");
const path = require("path");

const filePath = path.join(
  process.cwd(),
  "data",
  "product-image-updates.json"
);

const file = JSON.parse(
  fs.readFileSync(filePath, "utf8")
);

async function checkImage(url) {
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Range: "bytes=0-1023",
        "User-Agent": "Mozilla/5.0"
      },
      signal: AbortSignal.timeout(15000)
    });

    const contentType =
      response.headers.get("content-type") || "";

    const result = {
      status: response.status,
      isImage: contentType.toLowerCase().startsWith("image/")
    };

    if (response.body) {
      await response.body.cancel();
    }

    return result;
  } catch (error) {
    return {
      status: "FAILED",
      isImage: false,
      error: error.message
    };
  }
}

async function main() {
  const failed = [];
  let checked = 0;

  console.log("\nCHECKING PRODUCT IMAGE URLS...\n");

  for (const product of file.products) {
    for (const url of product.images || []) {
      checked++;

      const result = await checkImage(url);

      if (
        result.status !== 200 &&
        result.status !== 206 ||
        !result.isImage
      ) {
        console.log("IMAGE PROBLEM:", product.sku);
        console.log("URL:", url);
        console.log("STATUS:", result.status);
        console.log("IMAGE CONTENT:", result.isImage);

        failed.push({
          sku: product.sku,
          url,
          ...result
        });
      } else {
        console.log("IMAGE OK:", product.sku);
      }
    }
  }

  const reportPath = path.join(
    process.cwd(),
    "data",
    "product-image-url-check.json"
  );

  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        checked,
        failed: failed.length,
        problems: failed
      },
      null,
      2
    )
  );

  console.log("\n========== CHECK COMPLETE ==========");
  console.log("URLs checked:", checked);
  console.log("Problem URLs:", failed.length);
  console.log("Report saved:", reportPath);
}

main();
