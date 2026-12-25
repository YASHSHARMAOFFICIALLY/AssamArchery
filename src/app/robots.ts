import type { MetadataRoute } from "next";
import { site } from "@/data/site";

export const dynamic = "force-static";

// The X-Robots-Tag line in public/_headers still keeps the temporary address out of Google.
// Pages stay readable here, because a crawler that may not open a page never sees that line.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/account"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
