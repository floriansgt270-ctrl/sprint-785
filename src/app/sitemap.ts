import type { MetadataRoute } from "next";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/cgv", "/mentions-legales", "/confidentialite", "/cookies"].map((path) => ({ url: `${process.env.SITE_URL}${path}` }));
}
