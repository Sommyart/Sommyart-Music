import { useEffect, useState } from "react";
import { extractCoverArt } from "@/lib/extractCoverArt";
import { needsThumb, thumbFor, thumbNow } from "@/lib/thumbs";

const PLACEHOLDER = "/images/logo.png";

/** True when the song has a real cover of its own (for album songs, the album's cover). */
export const hasRealCover = (coverUrl: string | null | undefined) => !!coverUrl && coverUrl !== PLACEHOLDER;

/**
 * The picture to show for a song. Its saved cover always wins (album songs carry the album's cover);
 * the picture built into the audio file is only used when there is no saved cover.
 */
export function useSongCover(track: { audioUrl: string; coverUrl?: string | null }, small = false): string {
  const full = useFullCover(track);
  const [thumb, setThumb] = useState<string | null>(() => (small && needsThumb(full) ? thumbNow(full) ?? null : null));
  useEffect(() => {
    if (!small || !needsThumb(full)) return setThumb(null);
    const now = thumbNow(full);
    if (now) return setThumb(now);
    setThumb(null);
    let cancelled = false;
    thumbFor(full).then((t) => {
      if (!cancelled) setThumb(t);
    });
    return () => {
      cancelled = true;
    };
  }, [full, small]);
  // While a small picture is being made, show the logo rather than starting a second, heavy download.
  if (small && needsThumb(full)) return thumb ?? PLACEHOLDER;
  return full;
}

function useFullCover(track: { audioUrl: string; coverUrl?: string | null }): string {
  const real = hasRealCover(track.coverUrl);
  const [embedded, setEmbedded] = useState<string | null>(null);
  useEffect(() => {
    setEmbedded(null);
    if (real) return;
    let cancelled = false;
    extractCoverArt(track.audioUrl).then((c) => {
      if (!cancelled && c) setEmbedded(c);
    });
    return () => {
      cancelled = true;
    };
  }, [track.audioUrl, real]);
  return real ? (track.coverUrl as string) : embedded || track.coverUrl || PLACEHOLDER;
}
