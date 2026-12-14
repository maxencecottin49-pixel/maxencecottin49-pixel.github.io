// Plateau — serveur en ligne (fonction Supabase « plateau »).
// Rôle : faire pour le site ce que l'app Mac fait en local (Spotify, images du web, mails, IA).
// Chaque appel doit porter le jeton de l'équipe (tiré du mot de passe commun) : sans lui, rien ne répond.
// Secrets à ranger dans Supabase > Edge Functions > Secrets (tous facultatifs) :
//   SPOTIFY_ID, SPOTIFY_SECRET           → recherche de sons
//   GMAIL_USER, GMAIL_APP_PASSWORD       → envoi direct des mails (mot de passe d'application Google)
//   ANTHROPIC_API_KEY                    → IA (Claude), payant à l'usage
import Anthropic from "npm:@anthropic-ai/sdk";
import nodemailer from "npm:nodemailer@6";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const env = (k: string) => (Deno.env.get(k) || "").trim();
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";

/* ---- Jeton de l'équipe : vérifié par la base (fonction plateau_ok) ---- */
const okCache = new Map<string, number>();
async function teamOK(tok: string) {
  if (!tok || !/^[0-9a-f]{64}$/.test(tok)) return false;
  if ((okCache.get(tok) || 0) > Date.now()) return true;
  const key = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_ANON_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/plateau_ok", {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ tok }),
  });
  const ok = r.ok && (await r.json()) === true;
  if (ok) okCache.set(tok, Date.now() + 10 * 60e3);
  return ok;
}

/* ---- Spotify (identifiants d'application, sans compte) ---- */
let SP: { t: string; exp: number } | null = null;
async function spotifyToken() {
  if (SP && SP.exp > Date.now() + 60e3) return SP.t;
  const id = env("SPOTIFY_ID"), sec = env("SPOTIFY_SECRET");
  if (!id || !sec) throw new Error("Spotify n’est pas configuré (secrets SPOTIFY_ID et SPOTIFY_SECRET).");
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(id + ":" + sec), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const j = await r.json();
  if (!j.access_token) throw new Error("Spotify refuse les identifiants : " + (j.error_description || j.error || r.status));
  SP = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return SP.t;
}
async function spotify({ q = "", limit = 8, type = "track", offset = 0 }: Record<string, any>) {
  const tp = type === "artist" ? "artist" : "track";
  const url = "https://api.spotify.com/v1/search?type=" + tp + "&market=FR&limit=" + Math.min(10, Math.max(1, Number(limit) || 8)) +
    "&offset=" + Math.min(990, Math.max(0, Number(offset) || 0)) + "&q=" + encodeURIComponent(String(q).slice(0, 200));
  const r = await fetch(url, { headers: { Authorization: "Bearer " + (await spotifyToken()) } });
  const j = await r.json();
  if (j.error) { if (j.error.status === 401) SP = null; throw new Error("Spotify : " + (j.error.message || j.error.status)); }
  if (tp === "artist") return (j.artists?.items || []).filter(Boolean).map((x: any) => {
    const im = x.images || [];
    return { id: x.id, name: x.name, image: (im[1] || im[0] || {}).url || "", genres: x.genres || [], followers: x.followers ? x.followers.total : null, popularity: x.popularity, url: x.external_urls?.spotify || "https://open.spotify.com/artist/" + x.id };
  });
  return (j.tracks?.items || []).filter(Boolean).map((t: any) => {
    const im = t.album?.images || [];
    return { id: t.id, name: t.name, artists: (t.artists || []).map((x: any) => x.name).join(", "), album: t.album ? t.album.name : "", year: (t.album?.release_date || "").slice(0, 4),
      image: (im[1] || im[0] || {}).url || "", url: t.external_urls?.spotify || "https://open.spotify.com/track/" + t.id, ms: t.duration_ms, popularity: t.popularity, explicit: !!t.explicit };
  });
}

/* ---- Images du web (lien direct ou page avec og:image) ---- */
function publicURL(u: string) {
  let x: URL; try { x = new URL(u); } catch { return false; }
  if (!/^https?:$/.test(x.protocol)) return false;
  return !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/i.test(x.hostname);
}
async function image({ url }: Record<string, any>) {
  if (!publicURL(url)) throw new Error("Lien non valide");
  let r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  let ct = r.headers.get("content-type") || "";
  if (!/^image\//i.test(ct)) {
    const html = (await r.text()).slice(0, 600000);
    const m = /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i.exec(html)
      || /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i.exec(html);
    if (!m) throw new Error("Aucune image trouvée sur cette page");
    const src = new URL(m[1].replace(/&amp;/g, "&"), url).href;
    if (!publicURL(src)) throw new Error("Image introuvable");
    r = await fetch(src, { headers: { "User-Agent": UA } });
    ct = r.headers.get("content-type") || "";
    if (!/^image\//i.test(ct)) throw new Error("Image introuvable");
  }
  const buf = new Uint8Array(await r.arrayBuffer());
  if (buf.length > 15e6) throw new Error("Image trop lourde (15 Mo max)");
  if (buf.length < 500) throw new Error("Téléchargement impossible");
  let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { type: ct.split(";")[0], data: btoa(s), name: new URL(url).hostname.replace(/^www\./, "") };
}
async function get({ url }: Record<string, any>) {
  if (!/^https:\/\/api\.are\.na\//.test(String(url))) throw new Error("Adresse non autorisée");
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Plateau/1.0" } });
  return { text: await r.text() };
}

/* ---- Mails : envoi direct par Gmail (port 465) ---- */
async function mail(m: Record<string, any>) {
  const user = env("GMAIL_USER"), pass = env("GMAIL_APP_PASSWORD").replace(/\s+/g, "");
  if (!user || !pass) throw new Error("MAIL_OFF");
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  const list = (x: unknown) => (Array.isArray(x) ? x : []).filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(a)));
  const to = list(m.to), cc = list(m.cc), bcc = list(m.bcc);
  if (!to.length && !cc.length && !bcc.length) throw new Error("Aucun destinataire");
  await t.sendMail({
    from: m.fromName ? `"${String(m.fromName).replace(/"/g, "")}" <${user}>` : user,
    replyTo: m.from && m.from !== user ? m.from : undefined,
    to, cc, bcc,
    subject: String(m.subject || "").slice(0, 300),
    text: String(m.body || ""),
    attachments: (Array.isArray(m.attachments) ? m.attachments : []).slice(0, 10).map((a: any) => ({ filename: String(a.name || "piece-jointe"), content: String(a.data || ""), encoding: "base64", contentType: a.type })),
  });
  return { sent: true };
}

/* ---- IA (Claude) ---- */
const MODEL = "claude-haiku-5-5";
function claude() {
  const k = env("ANTHROPIC_API_KEY");
  if (!k) throw new Error("L’IA n’est pas activée (secret ANTHROPIC_API_KEY).");
  return new Anthropic({ apiKey: k });
}
async function ai({ system = "", prompt = "" }: Record<string, any>) {
  const msg = await claude().messages.create({
    model: MODEL, max_tokens: 2048,
    system: String(system).slice(0, 20000) || undefined,
    messages: [{ role: "user", content: String(prompt).slice(0, 40000) }],
  });
  return { text: msg.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("") };
}
async function tags({ image: dataURL = "" }: Record<string, any>) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(String(dataURL));
  if (!m) throw new Error("Image illisible");
  const msg = await claude().messages.create({
    model: MODEL, max_tokens: 400,
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: m[1] as "image/jpeg", data: m[2] } },
      { type: "text", text: "Décris cette image pour chercher des références visuelles : réponds uniquement par un tableau JSON de 8 à 12 mots-clés en anglais (sujet, lumière, couleurs, cadrage, ambiance)." },
    ] }],
  });
  const txt = msg.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  let labels: string[] = [];
  try { labels = JSON.parse((/\[[\s\S]*\]/.exec(txt) || ["[]"])[0]); } catch { /* */ }
  return { labels: labels.filter((x) => typeof x === "string").slice(0, 12) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST attendu" }, 405);
  let body: Record<string, any>;
  try { body = await req.json(); } catch { return json({ error: "Requête illisible" }, 400); }
  try {
    if (!(await teamOK(body.tok))) return json({ error: "Mot de passe de l’équipe incorrect" }, 401);
    switch (body.action) {
      case "status": return json({ spotify: !!(env("SPOTIFY_ID") && env("SPOTIFY_SECRET")), mail: !!(env("GMAIL_USER") && env("GMAIL_APP_PASSWORD")), ai: !!env("ANTHROPIC_API_KEY") });
      case "spotify": return json({ items: await spotify(body) });
      case "image": return json(await image(body));
      case "get": return json(await get(body));
      case "mail": return json(await mail(body));
      case "ai": return json(await ai(body));
      case "tags": return json(await tags(body));
      default: return json({ error: "Action inconnue" }, 400);
    }
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 400);
  }
});
