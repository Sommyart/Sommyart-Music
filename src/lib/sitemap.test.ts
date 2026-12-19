import { describe, expect, it } from "vitest";
import { buildSitemap } from "../../api/sitemap";

describe("sitemap", () => {
  it("lists pages on the music.sommyartimagery.online address", () => {
    const xml = buildSitemap([
      { loc: "/", changefreq: "daily", priority: "1.0" },
      { loc: "/song/abc", lastmod: "2026-12-01", changefreq: "monthly", priority: "0.7" },
    ]);
    expect(xml).toContain("<loc>https://music.sommyartimagery.online/</loc>");
    expect(xml).toContain("<loc>https://music.sommyartimagery.online/song/abc</loc>");
    expect(xml).toContain("<lastmod>2026-12-01</lastmod>");
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });
});
