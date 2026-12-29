import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: "https://www.mesoanddiet.com",
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...["coaching", "privacy", "terms"].map((path) => ({
      url: `https://www.mesoanddiet.com/${path}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
