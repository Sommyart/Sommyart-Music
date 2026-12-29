// Serves /sitemap.xml: the main pages plus every album, song and artist page, read fresh from the
// database, so Google finds new releases on its own. If the database can't be reached it still
// returns the main pages.

export const config = { runtime: "edge" };

const SUPABASE_URL = "https://biksluembwawllqdalct.supabase.co";
// The public (publishable) key: the same one the website already ships to every visitor.
const SUPABASE_KEY = "sb_publishable_QYfrSeMI1myHi7G21q-RXA_ozzllW2I";
const SITE = "https://music.sommyartimagery.online";

type Entry = { loc: string; lastmod?: string; changefreq: string; priority: string };

const MAIN_PAGES: Entry[] = [
  { loc: "/", changefreq: "daily", priority: "1.0" },
  { loc: "/albums", changefreq: "weekly", priority: "0.9" },
  { loc: "/playlist", changefreq: "weekly", priority: "0.8" },
];

const ID = /^[0-9a-f-]{36}$/i;

async function rows(table: string, cols: string): Promise<Record<string, unknown>[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${cols}&limit=5000`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

const day = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildSitemap(entries: Entry[]): string {
  const urls = entries
    .map((e) =>
      [
        "  <url>",
        `    <loc>${esc(SITE + e.loc)}</loc>`,
        e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : "",
        `    <changefreq>${e.changefreq}</changefreq>`,
        `    <priority>${e.priority}</priority>`,
        "  </url>",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export default async function handler(): Promise<Response> {
  const entries: Entry[] = [...MAIN_PAGES];
  try {
    const [albums, songs, artists] = await Promise.all([
      rows("albums", "id,updated_at"),
      rows("songs", "id,uploaded_at"),
      rows("artists", "id,updated_at"),
    ]);
    for (const a of albums)
      if (ID.test(String(a.id)))
        entries.push({ loc: `/album/${a.id}`, lastmod: day(a.updated_at), changefreq: "weekly", priority: "0.8" });
    for (const s of songs)
      if (ID.test(String(s.id)))
        entries.push({ loc: `/song/${s.id}`, lastmod: day(s.uploaded_at), changefreq: "monthly", priority: "0.7" });
    for (const a of artists)
      if (ID.test(String(a.id)))
        entries.push({ loc: `/artist/${a.id}`, lastmod: day(a.updated_at), changefreq: "weekly", priority: "0.7" });
  } catch {
    /* keep the main pages */
  }
  return new Response(buildSitemap(entries), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
