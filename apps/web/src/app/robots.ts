import type { MetadataRoute } from "next";

const SITE_URL = process.env.APP_BASE_URL ?? "https://credo.coresolution.digital";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
