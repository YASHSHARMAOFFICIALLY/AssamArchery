import type { MetadataRoute } from "next";
import { site } from "@/data/site";

export const dynamic = "force-static";

/** Pages load their news, lists and photos from here, so Google has to read them. "$" ends the address. */
const publishedData = ["/api/content$", "/api/public-members$", "/api/results$", "/api/files/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", ...publishedData], disallow: ["/api/", "/account"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
