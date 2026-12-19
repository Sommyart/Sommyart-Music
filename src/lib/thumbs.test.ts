import { describe, expect, it } from "vitest";
import { needsThumb, thumbFor } from "./thumbs";

describe("thumbs", () => {
  it("only shrinks covers from other websites", () => {
    expect(needsThumb("https://pub-x.r2.dev/covers/a.png")).toBe(true);
    expect(needsThumb("/images/logo.png")).toBe(false);
    expect(needsThumb(`${window.location.origin}/x.png`)).toBe(false);
    expect(needsThumb("blob:abc")).toBe(false);
    expect(needsThumb("data:image/png;base64,AAAA")).toBe(false);
    expect(needsThumb(null)).toBe(false);
  });
  it("hands back covers it does not shrink as they are", async () => {
    expect(await thumbFor("/images/logo.png")).toBe("/images/logo.png");
  });
});
