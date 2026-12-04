import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { AI_BOTS } from "@/lib/bots";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
      { userAgent: [...AI_BOTS], disallow: "/" }, // AI crawlers / training scrapers: the whole site is off limits
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
