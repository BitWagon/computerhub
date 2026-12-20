
const fs = require("fs");
const path = require("path");

const mappingPath = path.join(
  process.cwd(),
  "data",
  "product-image-updates.json"
);

const mapping = JSON.parse(
  fs.readFileSync(mappingPath, "utf8")
);

const skus = [
  "83SKX000R1-R",
  "S03-0933WB-R"
];

for (const sku of skus) {
  console.log("\n================================");
  console.log("SKU:", sku);
  console.log("================================");

  const matches = mapping.products.filter(
    (product) => product.sku === sku
  );

  console.log("Entries found:", matches.length);

  for (const product of matches) {
    console.log(JSON.stringify(product, null, 2));
  }
}
