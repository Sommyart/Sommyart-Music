// Welcome emails and "new song" emails, sent with Resend.
// Called by database triggers (see migration 20261203120000), never by the app.
// Also serves the unsubscribe link that is at the bottom of every email.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE = "https://music.sommyartimagery.online";
const STUDIO = "https://studio.sommyartimagery.online";
const FROM = "Sommyart Music <noreply@sommyartimagery.online>";
const FN_URL = "https://biksluembwawllqdalct.supabase.co/functions/v1/send-user-emails";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/* ---------------------------- unsubscribe links ---------------------------- */

async function sign(userId: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`unsub:${userId}`)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
const unsubUrl = async (userId: string, secret: string) => `${FN_URL}?u=${userId}&t=${await sign(userId, secret)}`;

/* --------------------------------- layout ---------------------------------- */

function layout(heading: string, bodyHtml: string, unsub: string) {
  return `<!doctype html><html><body style="margin:0;background:#0A0F1F;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#E8F0FF">
<div style="max-width:520px;margin:0 auto;background:#111a33;border:1px solid #1f3a5f;border-radius:14px;padding:28px">
<div style="font-size:13px;letter-spacing:3px;color:#00E5FF;margin-bottom:14px">SOMMYART MUSIC</div>
<h1 style="font-size:22px;margin:0 0 14px;color:#ffffff">${esc(heading)}</h1>
${bodyHtml}
</div>
<p style="max-width:520px;margin:14px auto 0;font-size:12px;color:#8aa0c8;text-align:center">
You get this because your email is on a Sommyart Music account. <a href="${unsub}" style="color:#00E5FF">Unsubscribe</a>
</p></body></html>`;
}
const button = (href: string, label: string) =>
  `<p style="margin:20px 0"><a href="${href}" style="background:#00E5FF;color:#0A0F1F;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px;display:inline-block">${esc(label)}</a></p>`;
const p = (t: string) => `<p style="font-size:15px;line-height:1.6;margin:0 0 12px;color:#cfe0ff">${t}</p>`;

function welcomeEmail(name: string, unsub: string) {
  const html = layout(`Welcome, ${name}!`,
    p("Your Sommyart Music account is ready. Stream songs and albums, follow your favourite artists, make playlists, and download music to play offline in the Android app.") +
    button(SITE, "Open Sommyart Music") +
    `<h2 style="font-size:17px;margin:22px 0 8px;color:#ffffff">Want to share your own music?</h2>` +
    p("You can become an artist on Sommyart Music. Here is how:") +
    `<ol style="font-size:15px;line-height:1.7;color:#cfe0ff;padding-left:20px;margin:0 0 12px">
<li>Open <strong>Sommyart Studio</strong> with the button below.</li>
<li>Sign in with the same account you use for the music app.</li>
<li>Fill in the <strong>Become an artist</strong> form: your artist name, genre, a short bio and a profile picture.</li>
<li>The Sommyart team reviews your request. Once you are approved, you can upload your own songs and albums.</li>
</ol>` +
    button(STUDIO, "Become an artist"), unsub);
  const text = `Welcome, ${name}!\n\nYour Sommyart Music account is ready: ${SITE}\n\nWant to share your own music? Become an artist:\n1. Open Sommyart Studio: ${STUDIO}\n2. Sign in with the same account you use for the music app.\n3. Fill in the "Become an artist" form: artist name, genre, short bio and a profile picture.\n4. The Sommyart team reviews your request. Once approved, you can upload your own songs and albums.\n\nUnsubscribe: ${unsub}`;
  return { subject: "Welcome to Sommyart Music", html, text };
}

type Song = { id: string; title: string; artist: string; artist_id: string | null; album_id: string | null; uploaded_at: string; song_artists?: { artist_id: string }[] };

function songEmail(songs: Song[], unsub: string) {
  const first = songs[0];
  const sameAlbum = songs.length > 1 && songs.every((s) => s.album_id && s.album_id === first.album_id);
  let subject: string, heading: string, lines: string, link: string, label: string;
  if (songs.length === 1) {
    subject = `New song: ${first.title} by ${first.artist}`;
    heading = "A new song just dropped";
    lines = p(`<strong>${esc(first.title)}</strong> by ${esc(first.artist)} is now on Sommyart Music.`);
    link = `${SITE}/song/${first.id}`;
    label = "Listen now";
  } else if (sameAlbum) {
    subject = `New album from ${first.artist}`;
    heading = "A new album just dropped";
    lines = p(`${esc(first.artist)} released a new album with ${songs.length} tracks, including <strong>${esc(first.title)}</strong>.`);
    link = `${SITE}/album/${first.album_id}`;
    label = "Listen to the album";
  } else {
    subject = `${songs.length} new songs on Sommyart Music`;
    heading = "New songs just dropped";
    lines = `<ul style="font-size:15px;line-height:1.7;color:#cfe0ff;padding-left:20px;margin:0 0 12px">${songs.slice(0, 8).map((s) => `<li><strong>${esc(s.title)}</strong> by ${esc(s.artist)}</li>`).join("")}</ul>`;
    link = SITE;
    label = "Open Sommyart Music";
  }
  const html = layout(heading, lines + button(link, label), unsub);
  const text = `${heading}\n\n${songs.slice(0, 8).map((s) => `${s.title} by ${s.artist}`).join("\n")}\n\n${link}\n\nUnsubscribe: ${unsub}`;
  return { subject, html, text };
}

/* ---------------------------------- Resend --------------------------------- */

async function sendMail(key: string, to: string, mail: { subject: string; html: string; text: string }, unsub: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM, to: [to], subject: mail.subject, html: mail.html, text: mail.text,
      headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const isRealEmail = (e?: string | null) => !!e && !e.toLowerCase().endsWith("@sommyart.app");
const nameOf = (u: any) => String(u?.user_metadata?.display_name || u?.user_metadata?.full_name || u?.user_metadata?.name || "").trim().split(/\s+/)[0] || "there";

/* --------------------------------- Handler --------------------------------- */

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: secretRow } = await db.rpc("email_webhook_secret");
  const secret: string | null = typeof secretRow === "string" ? secretRow : null;
  const url = new URL(req.url);

  // Unsubscribe link (GET from the email, POST from a mail app's one-click button).
  if (url.searchParams.has("u")) {
    const uid = url.searchParams.get("u") ?? "";
    if (!secret || !/^[0-9a-f-]{36}$/i.test(uid) || (await sign(uid, secret)) !== url.searchParams.get("t")) {
      return new Response("This unsubscribe link is not valid.", { status: 400 });
    }
    await db.from("email_unsubscribes").upsert({ user_id: uid }, { onConflict: "user_id" });
    if (req.method === "POST") return new Response("ok");
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:Arial;background:#0A0F1F;color:#E8F0FF;text-align:center;padding:60px 20px"><h2>You are unsubscribed</h2><p>You will no longer get welcome or new song emails from Sommyart Music.</p><p><a style="color:#00E5FF" href="${SITE}">Back to Sommyart Music</a></p></body>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!secret || req.headers.get("x-webhook-secret") !== secret) return json({ error: "Not allowed" }, 401);
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) return json({ error: "RESEND_API_KEY is not set" }, 503); // before anything is claimed

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Bad body" }, 400); }

  if (body?.action === "welcome") {
    const uid = String(body.user_id ?? "");
    const { data: got, error } = await db.auth.admin.getUserById(uid);
    const user = got?.user;
    if (error || !user || !isRealEmail(user.email)) return json({ sent: 0, reason: "no real email" });
    const { data: claimed } = await db.from("welcome_emails_sent").upsert({ user_id: uid }, { onConflict: "user_id", ignoreDuplicates: true }).select("user_id");
    if (!claimed?.length) return json({ sent: 0, reason: "already welcomed" });
    const unsub = await unsubUrl(uid, secret);
    try {
      await sendMail(resendKey, user.email!, welcomeEmail(nameOf(user), unsub), unsub);
    } catch (e) {
      await db.from("welcome_emails_sent").delete().eq("user_id", uid); // let a retry try again
      return json({ error: (e as Error).message }, 502);
    }
    return json({ sent: 1 });
  }

  if (body?.action === "new_songs") {
    const songIds: string[] = Array.isArray(body.song_ids) ? body.song_ids.filter((x: unknown) => typeof x === "string").slice(0, 50) : [];
    if (!songIds.length) return json({ sent: 0, reason: "no songs" });
    await sleep(4000); // collaborators are saved a moment after the song
    const { data: claimed, error: claimErr } = await db.from("email_sent_songs")
      .upsert(songIds.map((song_id) => ({ song_id })), { onConflict: "song_id", ignoreDuplicates: true }).select("song_id");
    if (claimErr) return json({ error: claimErr.message }, 500);
    const ids = (claimed ?? []).map((r: { song_id: string }) => r.song_id);
    if (!ids.length) return json({ sent: 0, reason: "already announced" });

    const { data: rows, error: songErr } = await db.from("songs")
      .select("id,title,artist,artist_id,album_id,uploaded_at,song_artists(artist_id)").in("id", ids);
    if (songErr) return json({ error: songErr.message }, 500);
    const cutoff = Date.now() - 15 * 60 * 1000; // ignore old songs (bulk imports)
    const songs = ((rows ?? []) as Song[]).filter((s) => new Date(s.uploaded_at).getTime() > cutoff).sort((a, b) => a.title.localeCompare(b.title));
    if (!songs.length) return json({ sent: 0, reason: "nothing recent" });

    const artistIds = Array.from(new Set(songs.flatMap((s) => [s.artist_id, ...(s.song_artists ?? []).map((c) => c.artist_id)]).filter(Boolean))) as string[];
    const [{ data: owners }, { data: off }] = await Promise.all([
      db.from("artists").select("owner_user_id").in("id", artistIds),
      db.from("email_unsubscribes").select("user_id"),
    ]);
    const skip = new Set<string>([
      ...(owners ?? []).map((o: { owner_user_id: string | null }) => o.owner_user_id).filter(Boolean) as string[],
      ...(off ?? []).map((o: { user_id: string }) => o.user_id),
    ]);

    const recipients: { id: string; email: string }[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return json({ error: error.message }, 500);
      for (const u of data.users) if (isRealEmail(u.email) && u.email_confirmed_at && !skip.has(u.id)) recipients.push({ id: u.id, email: u.email! });
      if (data.users.length < 1000) break;
    }
    if (!recipients.length) return json({ sent: 0, reason: "no recipients" });

    let sent = 0, failed = 0, lastError = "";
    for (const r of recipients) {
      const unsub = await unsubUrl(r.id, secret);
      try { await sendMail(resendKey, r.email, songEmail(songs, unsub), unsub); sent++; }
      catch (e) { failed++; lastError = (e as Error).message; }
      await sleep(150); // stay under Resend's 10 requests a second
    }
    return json({ sent, failed, lastError: failed ? lastError : undefined });
  }

  return json({ error: "Unknown action" }, 400);
});
