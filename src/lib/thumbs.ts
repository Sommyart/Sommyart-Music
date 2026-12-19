/**
 * Small cover pictures for lists.
 *
 * The full covers are big (often over 2 MB each), and a list such as Downloads asks for dozens at
 * once from storage that throttles busy visitors, so some never arrive and everything loads again
 * on the next visit. Here each cover is fetched once, a few at a time, shrunk to a small square
 * and kept on the phone, so lists open instantly, even offline.
 */

const CACHE_NAME = "sommyart-thumbs-v1";
const SIZE = 192;
const LIMIT = 3;
const TRIES = 3;

const ready = new Map<string, string>(); // cover address -> small picture ready to show
const inFlight = new Map<string, Promise<string>>();
let active = 0;
const waiting: Array<() => void> = [];

function inLine<T>(job: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      active++;
      job().then(resolve, reject).finally(() => {
        active--;
        waiting.shift()?.();
      });
    };
    if (active < LIMIT) run();
    else waiting.push(run);
  });
}

/** Covers that are already small, built into the app, or not an ordinary web address are shown as they are. */
export const needsThumb = (url: string | null | undefined): url is string =>
  !!url && /^https?:\/\//.test(url) && typeof window !== "undefined" && !url.startsWith(window.location.origin);

const keyFor = (url: string) => `${window.location.origin}/__thumb/${SIZE}/${encodeURIComponent(url)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function download(url: string): Promise<Blob> {
  let last: unknown;
  for (let i = 0; i < TRIES; i++) {
    try {
      const res = await fetch(url, { mode: "cors", credentials: "omit" });
      if (res.ok) return await res.blob();
      last = new Error(`HTTP ${res.status}`);
    } catch (e) {
      last = e;
    }
    await sleep(700 * (i + 1));
  }
  throw last;
}

async function shrink(blob: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#0A0F1F";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close?.();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("could not encode"))), "image/jpeg", 0.8),
  );
}

/** A small picture for this cover, or the original address if it could not be made. */
export function thumbFor(url: string): Promise<string> {
  if (!needsThumb(url)) return Promise.resolve(url);
  const hit = ready.get(url);
  if (hit) return Promise.resolve(hit);
  const pending = inFlight.get(url);
  if (pending) return pending;

  const job = (async () => {
    try {
      const cache = "caches" in window ? await caches.open(CACHE_NAME) : null;
      const saved = cache ? await cache.match(keyFor(url)) : undefined;
      let small: Blob;
      if (saved) {
        small = await saved.blob();
      } else {
        small = await inLine(async () => shrink(await download(url)));
        try {
          await cache?.put(keyFor(url), new Response(small, { headers: { "Content-Type": "image/jpeg" } }));
        } catch {
          /* no room to keep it: still show it this time */
        }
      }
      const made = URL.createObjectURL(small);
      ready.set(url, made);
      return made;
    } catch {
      return url; // show the full picture instead; try again next time
    } finally {
      inFlight.delete(url);
    }
  })();
  inFlight.set(url, job);
  return job;
}

/** The small picture already made for this cover, if any (so a list does not flash on re-open). */
export const thumbNow = (url: string) => ready.get(url);
