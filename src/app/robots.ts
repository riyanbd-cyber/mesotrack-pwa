import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/app/", "/coach/", "/api/", "/auth/"],
      },
    ],
    sitemap: "https://www.mesoanddiet.com/sitemap.xml",
  };
}
