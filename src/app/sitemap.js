import { connectDB } from "@/lib/mongodb";
import Product from "@/models/Product";
import Category from "@/models/Category";

export default async function sitemap() {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const now = new Date();

  const staticRoutes = [
    "",
    "/products",
    "/category",
    "/about",
    "/contact",
    "/faq",
    "/privacy",
    "/terms",
    "/cookies",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: now,
    changeFrequency: path === "" || path === "/products" ? "daily" : "monthly",
    priority: path === "" ? 1 : path === "/products" ? 0.9 : 0.5,
  }));

  try {
    await connectDB();

    const [products, categories] = await Promise.all([
      Product.find({ isActive: true }).select("_id updatedAt").lean(),
      Category.find({ isActive: true }).select("slug updatedAt").lean(),
    ]);

    const productRoutes = products.map((product) => ({
      url: `${baseUrl}/products/${product._id}`,
      lastModified: product.updatedAt || now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const supportedCategorySlugs = new Set([
      "laptops",
      "desktops",
      "components",
      "monitors",
      "gaming",
      "accessories",
    ]);

    const categoryRoutes = categories
      .filter((category) => supportedCategorySlugs.has(category.slug))
      .map((category) => ({
      url: `${baseUrl}/category/${encodeURIComponent(category.slug)}`,
      lastModified: category.updatedAt || now,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    return [...staticRoutes, ...categoryRoutes, ...productRoutes];
  } catch (error) {
    console.error("Sitemap database lookup failed:", error);
    return staticRoutes;
  }
}
