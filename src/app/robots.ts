import type { MetadataRoute } from "next";
import { site } from "@/data/site";

export const dynamic = "force-static";

/** Pages load their news, lists and photos from here, so Google has to read them. "$" ends the address. */
const publishedData = ["/api/content$", "/api/public-members$", "/api/results$", "/api/files/"];

// The X-Robots-Tag line in public/_headers still keeps the temporary address out of Google.
// Pages stay readable here, because a crawler that may not open a page never sees that line.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", ...publishedData], disallow: ["/api/", "/account"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
