const MEDIA = "https://media.sommyartimagery.online/";

/** Smaller copy of a cover from our media host (Cloudflare resizes and caches it). Other URLs are returned unchanged. */
export function coverUrl(src: string | null | undefined, width: number): string | undefined {
  if (!src) return undefined;
  if (!src.startsWith(MEDIA) || src.includes("/cdn-cgi/image/")) return src;
  return `${MEDIA}cdn-cgi/image/width=${width},quality=80,format=auto/${src.slice(MEDIA.length)}`;
}
