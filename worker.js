// Money Odds — Cloudflare Worker
// PayHero for M-Pesa payments (both the main 7-day subscription and the
// one-time Exclusive slip), device restore for the main subscription,
// serving unlocked picks, pricing config, and an admin surface for
// managing Exclusive slips (publish, archive, grade) and manually
// unlocking via a pasted M-Pesa SMS.

const SUBSCRIPTION_DAYS = 7;
const KES_PRICE = 59;          // main 7-day subscription
const EXCLUSIVE_PRICE = 99;    // one-time, per VIP Golden Slip
const USD_PRICE = 2;
const MAX_EXCLUSIVE_HISTORY = 200;

// Known bookmaker domains → display name + brand color, for the badges shown
// on the VIP Golden Slip page. Falls back to a prettified bare domain name
// for anything not in this list, so an unrecognized site still shows
// something sensible instead of breaking.
const KNOWN_BOOKMAKERS = {
  "odibets.com": { name: "OdiBets", color: "#0FA958" },
  "betika.com": { name: "Betika", color: "#D0021B" },
  "sportpesa.com": { name: "SportPesa", color: "#00A99D" },
  "1xbet.com": { name: "1xBet", color: "#1E4DB7" },
  "melbet.com": { name: "Melbet", color: "#F5A623" },
  "mozzartbet.co.ke": { name: "Mozzart", color: "#E30613" },
  "betwinner.com": { name: "BetWinner", color: "#00A651" },
};

function detectBookmaker(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const known = KNOWN_BOOKMAKERS[host];
    if (known) return { domain: host, name: known.name, color: known.color };
    const base = host.split(".")[0];
    const name = base.charAt(0).toUpperCase() + base.slice(1);
    return { domain: host, name, color: "#8B92A5" };
  } catch (e) {
    return null;
  }
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Key, X-Agent-Token",
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders() },
  });
}

function normalizePhone(phone) {
  let p = (phone || "").replace(/[^0-9]/g, "");
  if (p.startsWith("2540")) p = "254" + p.slice(4);
  else if (p.startsWith("254")) { /* already international */ }
  else if (p.startsWith("0")) p = "254" + p.slice(1);
  else if (p.length === 9) p = "254" + p;
  return p;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Approximate rate limit (KV is eventually consistent). Fails open so a KV
// problem never blocks real customers.
async function tooMany(env, name, max, seconds) {
  try {
    const key = `limit:${name}`;
    const n = parseInt((await env.UNLOCKS.get(key)) || "0", 10);
    if (n >= max) return true;
    await env.UNLOCKS.put(key, String(n + 1), { expirationTtl: seconds });
  } catch (e) { console.log("limit error", String(e)); }
  return false;
}

function isAdmin(request, env) {
  const key = request.headers.get("x-admin-key");
  return !!env.ADMIN_API_KEY && key === env.ADMIN_API_KEY;
}

async function githubFetch(env, path) {
  const url = `https://api.github.com/repos/${env.PRIVATE_REPO}/contents/${path}`;
  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      "User-Agent": "money-odds-api-worker",
      Accept: "application/vnd.github.raw+json",
    },
  });
  if (!resp.ok) {
    throw new Error(`GitHub fetch failed ${resp.status} ${await resp.text()}`);
  }
  return resp.json();
}

// ------------------------------------------------------------- main access

// Looks up a live subscription by phone. Falls back to asking PayHero about
// any recent payment from that number, so a missed webhook never strands a
// customer who already paid.
async function findSubscriptionByPhone(env, phone) {
  const raw = await env.UNLOCKS.get(`phone:${phone}`);
  if (raw) {
    const data = JSON.parse(raw);
    if (data.expiry > Date.now()) return { status: "active", data };
    return { status: "expired" };
  }
  const refId = await env.UNLOCKS.get(`pending-phone:sub:${phone}`);
  if (refId) {
    const resolved = await resolvePendingByRef(env, refId);
    if (resolved && resolved.status === "complete" && resolved.kind === "subscription") {
      const again = await env.UNLOCKS.get(`phone:${phone}`);
      if (again) return { status: "active", data: JSON.parse(again) };
    }
  }
  return { status: "not_found" };
}

async function handleRestore(request, env) {
  const { searchParams } = new URL(request.url);
  const phone = normalizePhone(searchParams.get("phone"));
  if (!phone) return json({ error: "missing_phone" }, 400);
  const found = await findSubscriptionByPhone(env, phone);
  if (found.status === "active") return json({ status: "active", token: found.data.token, expiry: found.data.expiry });
  return json({ status: found.status });
}

const PICKS_CACHE_KEY = "private-picks-cache";

// Reads the private picks from GitHub; if GitHub is slow or errors, serves the
// last good copy so paying customers are never locked out by an outage.
async function loadPrivatePicks(env) {
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      const data = await githubFetch(env, "private_picks.json");
      if (data && data.picks) {
        try { await env.UNLOCKS.put(PICKS_CACHE_KEY, JSON.stringify(data), { expirationTtl: 3 * 86400 }); } catch (e) { /* cache only */ }
        return data;
      }
      lastErr = new Error("private_picks.json has no picks");
    } catch (e) { lastErr = e; }
  }
  const cached = await env.UNLOCKS.get(PICKS_CACHE_KEY);
  if (cached) return JSON.parse(cached);
  throw lastErr || new Error("no_picks");
}

async function handleUnlockedPicks(request, env) {
  const { searchParams } = new URL(request.url);
  let token = searchParams.get("token");
  const phone = normalizePhone(searchParams.get("phone") || "");
  let data = null;

  if (token) {
    const raw = await env.UNLOCKS.get(`token:${token}`);
    if (raw) data = JSON.parse(raw);
  }
  if (!data && phone) {
    const found = await findSubscriptionByPhone(env, phone);
    if (found.status === "active") data = found.data;
  }
  if (!token && !phone) return json({ error: "missing_token" }, 400);
  if (!data) return json({ error: "invalid_or_expired" }, 403);
  if (data.expiry < Date.now()) return json({ error: "expired" }, 403);
  try {
    const privateData = await loadPrivatePicks(env);
    return json({ ok: true, expiry: data.expiry, token: data.token, privateData });
  } catch (e) {
    console.log("picks error", String(e));
    return json({ error: "could_not_load_pick_data" }, 502);
  }
}

// ------------------------------------------------------------- Exclusive
//
// KV "exclusive:current"  — the live, purchasable slip (no TTL, overwritten
//                            on publish). Shape:
//   { slip_id, created_at, combined_odds, price,
//     legs: [ { match, league, kickoff, pick, odds } ] }
//
// KV "exclusive:history"  — JSON array, newest first, of past slips, each
//                            with per-leg and overall results once graded:
//   { ...same fields as above, plus per leg "result": "win"|"loss"|null,
//     overall_result: "win"|"loss"|null, graded_at }

async function getCurrentSlip(env) {
  const raw = await env.UNLOCKS.get("exclusive:current");
  return raw ? JSON.parse(raw) : null;
}

async function getExclusiveHistory(env) {
  const raw = await env.UNLOCKS.get("exclusive:history");
  return raw ? JSON.parse(raw) : [];
}

async function saveExclusiveHistory(env, history) {
  await env.UNLOCKS.put("exclusive:history", JSON.stringify(history.slice(0, MAX_EXCLUSIVE_HISTORY)));
}

async function archiveCurrentSlip(env) {
  const current = await getCurrentSlip(env);
  if (!current) return null;
  const history = await getExclusiveHistory(env);
  history.unshift({
    ...current,
    legs: current.legs.map((l) => ({ ...l, result: null })),
    overall_result: null,
    graded_at: null,
  });
  await saveExclusiveHistory(env, history);
  return current;
}


// ------------------------------------------------- scheduled slips (EAT)
// KV "exclusive:scheduled" — queue of slips waiting to go live, each with a
// for_date (tomorrow / day after, East Africa Time). The next one goes live
// automatically once the live slip's matches have finished.
const MATCH_DURATION_MS = 150 * 60 * 1000;

function eatDate(offsetDays = 0) {
  return new Date(Date.now() + 3 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

async function getScheduled(env) {
  const raw = await env.UNLOCKS.get("exclusive:scheduled");
  const list = raw ? JSON.parse(raw) : [];
  return list.sort((a, b) => String(a.for_date).localeCompare(String(b.for_date)));
}

async function saveScheduled(env, list) {
  await env.UNLOCKS.put("exclusive:scheduled", JSON.stringify(list));
}

function isSlipComplete(slip) {
  const times = (slip.legs || []).map((l) => new Date(l.kickoff || "").getTime()).filter((t) => !isNaN(t));
  if (times.length) return Math.max(...times) + MATCH_DURATION_MS < Date.now();
  return Date.now() - new Date(slip.created_at).getTime() > 30 * 3600000;
}

function buildSlip(body) {
  return {
    slip_id: `excl_${Date.now()}`,
    created_at: new Date().toISOString(),
    combined_odds: Number(body.combined_odds) || null,
    price: EXCLUSIVE_PRICE,
    legs: body.legs.map((l) => ({
      match: l.match,
      league: l.league || "",
      kickoff: l.kickoff || null,
      pick: l.pick,
      odds: l.odds != null && l.odds !== "" ? Number(l.odds) : null,
    })),
  };
}

async function publishSlipNow(env, slip) {
  await archiveCurrentSlip(env);
  await env.UNLOCKS.put("exclusive:current", JSON.stringify({ ...slip, created_at: new Date().toISOString() }));
}

async function maybePublishScheduled(env) {
  try {
    const list = await getScheduled(env);
    if (!list.length) return false;
    const next = list[0];
    const current = await getCurrentSlip(env);
    if (current ? !isSlipComplete(current) : next.for_date > eatDate(0)) return false;
    const fresh = await getScheduled(env); // re-read: another request may have just published it
    if (!fresh.length || fresh[0].slip_id !== next.slip_id) return false;
    await saveScheduled(env, fresh.slice(1));
    const { for_date, ...slip } = next;
    await publishSlipNow(env, slip);
    return true;
  } catch (e) { console.log("scheduled publish error", String(e)); return false; }
}

async function handleAdminScheduledList(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  return json({ ok: true, scheduled: await getScheduled(env), tomorrow: eatDate(1), day_after: eatDate(2) });
}

async function handleAdminScheduledDelete(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const list = await getScheduled(env);
  await saveScheduled(env, list.filter((x) => x.slip_id !== body.slip_id));
  return json({ ok: true });
}

async function handleAdminScheduledPublishNow(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const list = await getScheduled(env);
  const item = list.find((x) => x.slip_id === body.slip_id);
  if (!item) return json({ error: "not_found" }, 404);
  await saveScheduled(env, list.filter((x) => x.slip_id !== body.slip_id));
  const { for_date, ...slip } = item;
  await publishSlipNow(env, slip);
  return json({ ok: true });
}

// ------------------------------------------------------ special links
async function getSpecialLinks(env) {
  const raw = await env.UNLOCKS.get("special-links");
  return raw ? JSON.parse(raw) : [];
}

async function handleAdminSpecialLinks(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  return json({ ok: true, links: await getSpecialLinks(env) });
}

async function handleAdminSpecialLinkAdd(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const url = (body.url || "").trim();
  if (!/^https?:\/\//i.test(url)) return json({ error: "invalid_url", note: "Link must start with http:// or https://" }, 400);
  const list = await getSpecialLinks(env);
  list.push({
    id: randomId(6),
    url,
    title: (body.title || "").trim().slice(0, 80) || "Special link",
    description: (body.description || "").trim().slice(0, 300),
    added_at: Date.now(),
  });
  await env.UNLOCKS.put("special-links", JSON.stringify(list));
  return json({ ok: true });
}

async function handleAdminSpecialLinkRemove(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const list = (await getSpecialLinks(env)).filter((x) => x.id !== body.id);
  await env.UNLOCKS.put("special-links", JSON.stringify(list));
  return json({ ok: true });
}

// ------------------------------------------------------------------ ads
// Ad Management System.
// KV "ads" — [{ id, title, image (data URL), has_video, caption, link,
//   show_after, duration, sound, active, priority (1-10), starts_at, ends_at,
//   max_impressions, added_at, updated_at, expired_at }]
// KV "ad-stats:<id>" — { impressions, clicks, last_shown }  (kept apart so the
//   big "ads" blob is not rewritten on every view)
// KV "ad-media:<id>" — uploaded video bytes.
// Status is derived: paused | scheduled | live | expired.
const AD_LIMIT = 20;

async function getAds(env) {
  const raw = await env.UNLOCKS.get("ads");
  return raw ? JSON.parse(raw) : [];
}

async function getAdStats(env, id) {
  const raw = await env.UNLOCKS.get(`ad-stats:${id}`);
  return raw ? JSON.parse(raw) : { impressions: 0, clicks: 0, last_shown: null };
}

function adStatus(ad, stats, now = Date.now()) {
  if (ad.ends_at && now >= ad.ends_at) return "expired";
  if (ad.max_impressions && stats && stats.impressions >= ad.max_impressions) return "expired";
  if (ad.expired_at) return "expired";
  if (!ad.active) return "paused";
  if (ad.starts_at && now < ad.starts_at) return "scheduled";
  return "live";
}

function parseTime(v) {
  if (v === null || v === "" || v === undefined) return null;
  const n = typeof v === "number" ? v : Date.parse(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Pull the editable fields out of a request body, clamped to safe values.
function adFields(body, base = {}) {
  const out = { ...base };
  if ("title" in body) out.title = String(body.title || "").trim().slice(0, 80);
  if ("caption" in body) out.caption = String(body.caption || "").trim().slice(0, 200);
  if ("link" in body) out.link = String(body.link || "").trim() || null;
  if ("show_after" in body) out.show_after = Math.min(Math.max(parseInt(body.show_after, 10) || 5, 1), 120);
  if ("duration" in body) out.duration = Math.min(Math.max(parseInt(body.duration, 10) || 10, 3), 120);
  if ("sound" in body) out.sound = body.sound !== false;
  if ("skip_after" in body) out.skip_after = Math.min(Math.max(parseInt(body.skip_after, 10) || 0, 0), 60);
  if ("priority" in body) out.priority = Math.min(Math.max(parseInt(body.priority, 10) || 5, 1), 10);
  if ("starts_at" in body) out.starts_at = parseTime(body.starts_at);
  if ("ends_at" in body) out.ends_at = parseTime(body.ends_at);
  if ("max_impressions" in body) { const m = parseInt(body.max_impressions, 10); out.max_impressions = m > 0 ? m : null; }
  if ("active" in body) out.active = !!body.active;
  return out;
}

function validateAd(ad) {
  if (ad.link && !/^https?:\/\//i.test(ad.link)) return "invalid_link";
  if (ad.starts_at && ad.ends_at && ad.ends_at <= ad.starts_at) return "end_before_start";
  if (ad.skip_after && ad.skip_after > (ad.duration || 10)) ad.skip_after = ad.duration || 10;
  return null;
}

// Validates and stores uploaded media; returns { image, video_type } or { error }.
async function storeAdMedia(env, id, body) {
  const image = body.image || "";
  const video = body.video || "";
  const hasImage = /^data:image\/(jpeg|png|webp);base64,/.test(image);
  const vm = /^data:(video\/(?:mp4|webm|quicktime));base64,/.exec(video);
  if (!hasImage && !vm) return { none: true };
  if (hasImage && image.length > 900000) return { error: "image_too_large" };
  if (vm) {
    const bin = atob(video.slice(video.indexOf(",") + 1));
    if (bin.length > 9 * 1024 * 1024) return { error: "video_too_large" };
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    await env.UNLOCKS.put(`ad-media:${id}`, bytes.buffer, { metadata: { type: vm[1] } });
  }
  return { image: hasImage ? image : "", has_video: !!vm };
}

// Site-wide queue settings: how many ads one visitor sees per session and the
// pause between them.
async function getAdSettings(env) {
  const raw = await env.UNLOCKS.get("ads-settings");
  const v = raw ? JSON.parse(raw) : {};
  return { per_visit: v.per_visit || 3, gap: v.gap || 3 };
}

// Returns the queue of live ads for one visit, ordered by a weighted shuffle:
// higher priority = more likely to be near the front (weight = priority²).
// When one ad finishes the site plays the next one in this list.
async function handleAdsCurrent(request, env) {
  const now = Date.now();
  const [ads, settings] = await Promise.all([getAds(env), getAdSettings(env)]);
  const candidates = [];
  for (const ad of ads) {
    if (!ad.active || ad.expired_at) continue;
    if (ad.starts_at && now < ad.starts_at) continue;
    if (ad.ends_at && now >= ad.ends_at) continue;
    if (ad.max_impressions) {
      const s = await getAdStats(env, ad.id);
      if (s.impressions >= ad.max_impressions) continue;
    }
    candidates.push(ad);
  }
  const origin = new URL(request.url).origin;
  const queue = [];
  const pool = candidates.slice();
  while (pool.length && queue.length < settings.per_visit) {
    const weights = pool.map((a) => Math.pow(a.priority || 5, 2));
    let r = Math.random() * weights.reduce((x, y) => x + y, 0);
    let pick = 0;
    for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { pick = i; break; } }
    const ad = pool.splice(pick, 1)[0];
    const out = { id: ad.id, image: ad.image, caption: ad.caption, link: ad.link, show_after: ad.show_after, duration: ad.duration, sound: ad.sound, skip_after: ad.skip_after || 0 };
    if (ad.has_video) out.video_url = `${origin}/ad-media?id=${ad.id}`;
    queue.push(out);
  }
  return json({ ok: true, ads: queue, ad: queue[0] || null, per_visit: settings.per_visit, gap: settings.gap });
}

async function handleAdminAdsSettings(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  if (request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const v = {
      per_visit: Math.min(Math.max(parseInt(body.per_visit, 10) || 3, 1), 10),
      gap: Math.min(Math.max(parseInt(body.gap, 10) || 3, 1), 60),
    };
    await env.UNLOCKS.put("ads-settings", JSON.stringify(v));
    return json({ ok: true, settings: v });
  }
  return json({ ok: true, settings: await getAdSettings(env) });
}

// Public: the site reports a view or a click. Accepts JSON or sendBeacon text.
async function handleAdEvent(request, env, kind) {
  let body = {};
  try { body = JSON.parse(await request.text()); } catch (e) {}
  const id = String(body.id || "");
  if (!/^[A-Za-z0-9]{4,20}$/.test(id)) return json({ error: "bad_id" }, 400);
  const ads = await getAds(env);
  if (!ads.some((a) => a.id === id)) return json({ error: "not_found" }, 404);
  const s = await getAdStats(env, id);
  if (kind === "click") s.clicks = (s.clicks || 0) + 1;
  else { s.impressions = (s.impressions || 0) + 1; s.last_shown = Date.now(); }
  await env.UNLOCKS.put(`ad-stats:${id}`, JSON.stringify(s));
  return json({ ok: true });
}

// Serves an uploaded ad video. Supports Range requests (needed by iPhone/Safari).
async function handleAdMedia(request, env) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[A-Za-z0-9]{4,20}$/.test(id)) return new Response("not found", { status: 404, headers: corsHeaders() });
  const { value, metadata } = await env.UNLOCKS.getWithMetadata(`ad-media:${id}`, "arrayBuffer");
  if (!value) return new Response("not found", { status: 404, headers: corsHeaders() });
  const type = (metadata && metadata.type) || "video/mp4";
  const total = value.byteLength;
  const base = { ...corsHeaders(), "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600" };
  const range = request.headers.get("Range");
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m) {
    let start = m[1] === "" ? Math.max(total - parseInt(m[2], 10), 0) : parseInt(m[1], 10);
    let end = m[1] !== "" && m[2] !== "" ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${total}` } });
    return new Response(value.slice(start, end + 1), { status: 206, headers: { ...base, "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(value, { status: 200, headers: { ...base, "Content-Length": String(total) } });
}

async function handleAdminAdsList(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const now = Date.now();
  const ads = await getAds(env);
  const out = [];
  for (const ad of ads) {
    const stats = await getAdStats(env, ad.id);
    out.push({ ...ad, priority: ad.priority || 5, stats, status: adStatus(ad, stats, now) });
  }
  return json({ ok: true, ads: out, limit: AD_LIMIT, now, settings: await getAdSettings(env) });
}

async function handleAdminAdsAdd(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const ads = await getAds(env);
  if (ads.length >= AD_LIMIT) return json({ error: "limit_reached", note: `You can keep up to ${AD_LIMIT} ads. Delete an old one first.` }, 400);

  const id = randomId(6);
  const ad = adFields(
    { title: "", caption: "", link: "", show_after: 5, duration: 10, sound: true, skip_after: 0, priority: 5, starts_at: null, ends_at: null, max_impressions: null, active: true, ...body },
    { id, added_at: Date.now() }
  );
  const bad = validateAd(ad);
  if (bad) return json({ error: bad }, 400);
  const media = await storeAdMedia(env, id, body);
  if (media.error) return json({ error: media.error, note: "Keep images under ~800 KB and videos under 9 MB." }, 400);
  if (media.none) return json({ error: "invalid_media", note: "Add a flyer image or a video." }, 400);
  ad.image = media.image; ad.has_video = media.has_video; ad.updated_at = ad.added_at;

  ads.unshift(ad);
  await env.UNLOCKS.put("ads", JSON.stringify(ads));
  return json({ ok: true, id });
}

// Edit fields, replace media, pause/activate, reset stats, or delete.
async function handleAdminAdsUpdate(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  let ads = await getAds(env);
  const idx = ads.findIndex((a) => a.id === body.id);
  if (idx === -1) return json({ error: "not_found" }, 404);

  if (body.dropRound) {
    j.history = j.history.filter((r) => r.round !== body.dropRound);
    await save();
    return json({ message: "Results deleted.", jackpot: j });
  }

  if (body.remove) {
    const gone = ads[idx];
    if (gone.has_video) await env.UNLOCKS.delete(`ad-media:${gone.id}`);
    await env.UNLOCKS.delete(`ad-stats:${gone.id}`);
    ads.splice(idx, 1);
    await env.UNLOCKS.put("ads", JSON.stringify(ads));
    return json({ ok: true });
  }
  if (body.reset_stats) {
    await env.UNLOCKS.delete(`ad-stats:${body.id}`);
  }

  const { id, image, video, remove, reset_stats, ...fields } = body;
  const updated = adFields(fields, ads[idx]);
  const bad = validateAd(updated);
  if (bad) return json({ error: bad }, 400);

  // Changing the end date, the cap or turning it back on revives an expired ad.
  if ("ends_at" in fields || "max_impressions" in fields || "active" in fields || reset_stats) {
    delete updated.expired_at;
  }

  if (image || video) {
    const media = await storeAdMedia(env, id, { image, video });
    if (media.error) return json({ error: media.error }, 400);
    if (!media.none) {
      if (ads[idx].has_video && !media.has_video) await env.UNLOCKS.delete(`ad-media:${id}`);
      updated.image = media.image; updated.has_video = media.has_video;
    }
  }
  updated.updated_at = Date.now();
  ads[idx] = updated;
  await env.UNLOCKS.put("ads", JSON.stringify(ads));
  return json({ ok: true });
}

// Cron: stamp ads whose campaign ended (date or impression cap) as expired and
// switch them off. Only writes to KV when something actually changed.
async function expireAds(env) {
  try {
    const now = Date.now();
    const ads = await getAds(env);
    let changed = false;
    for (const ad of ads) {
      if (ad.expired_at) continue;
      let ended = ad.ends_at && now >= ad.ends_at;
      if (!ended && ad.max_impressions) ended = (await getAdStats(env, ad.id)).impressions >= ad.max_impressions;
      if (ended) { ad.expired_at = now; ad.active = false; changed = true; }
    }
    if (changed) await env.UNLOCKS.put("ads", JSON.stringify(ads));
  } catch (e) { console.log("ad expiry error", String(e)); }
}

async function handleAdminExclusiveHistoryEdit(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  if (!body || !body.slip_id || !Array.isArray(body.legs)) return json({ error: "invalid_body" }, 400);
  const history = await getExclusiveHistory(env);
  const idx = history.findIndex((x) => x.slip_id === body.slip_id);
  if (idx === -1) return json({ error: "slip_not_found_in_history" }, 404);
  const ok = (v) => (v === "win" || v === "loss" ? v : null);
  const legs = body.legs.filter((l) => l.match && l.pick).map((l) => ({
    match: String(l.match).trim(),
    league: l.league || "",
    kickoff: l.kickoff || null,
    pick: String(l.pick).trim(),
    odds: l.odds != null && l.odds !== "" ? Number(l.odds) : null,
    result: ok(l.result),
  }));
  if (!legs.length) return json({ error: "no_legs" }, 400);
  history[idx] = {
    ...history[idx],
    legs,
    combined_odds: body.combined_odds != null && body.combined_odds !== "" ? Number(body.combined_odds) : history[idx].combined_odds,
    overall_result: ok(body.overall_result),
    graded_at: new Date().toISOString(),
  };
  await saveExclusiveHistory(env, history);
  return json({ ok: true });
}

function publicSlipTeaser(slip) {
  if (!slip) return null;
  return {
    slip_id: slip.slip_id,
    created_at: slip.created_at,
    combined_odds: slip.combined_odds,
    price: slip.price,
    leg_count: slip.legs.length,
    legs: slip.legs.map((l) => ({ match: l.match, league: l.league, kickoff: l.kickoff })),
  };
}

async function handleExclusiveCurrent(request, env) {
  await maybePublishScheduled(env);
  const slip = await getCurrentSlip(env);
  return json({ ok: true, slip: publicSlipTeaser(slip) });
}

async function handleExclusiveHistory(request, env) {
  const history = await getExclusiveHistory(env);
  return json({ ok: true, history });
}

// ------------------------------------------------------------- Bookmaker links
//
// Fully independent of match slips — a standing list the admin adds to or
// removes from at any time. KV "exclusive:bookmakers" — JSON array:
//   [ { id, url, domain, name, color, added_at } ]
// Unlocked by the same Ksh 99 payment that unlocks the current match slip
// (see handleExclusiveUnlocked), but otherwise has nothing to do with it —
// no publish/archive/grade lifecycle, just add and remove.

async function getBookmakers(env) {
  const raw = await env.UNLOCKS.get("exclusive:bookmakers");
  return raw ? JSON.parse(raw) : [];
}

async function saveBookmakers(env, list) {
  await env.UNLOCKS.put("exclusive:bookmakers", JSON.stringify(list));
}

async function handleBookmakersCurrent(request, env) {
  const list = await getBookmakers(env);
  return json({ ok: true, bookmakers: list.map((b) => ({ name: b.name, domain: b.domain, color: b.color })) }); // no url pre-payment
}

async function handleAdminBookmakersList(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const list = await getBookmakers(env);
  return json({ ok: true, bookmakers: list });
}

async function handleAdminBookmakersAdd(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }
  const url = (body.url || "").trim();
  if (!url) return json({ error: "missing_url" }, 400);

  const detected = detectBookmaker(url);
  if (!detected) return json({ error: "invalid_url" }, 400);

  const list = await getBookmakers(env);
  const normalized = url.toLowerCase();
  if (list.some((b) => b.url.toLowerCase() === normalized)) {
    return json({ error: "duplicate_link", note: "That exact link is already on the list." }, 409);
  }

  const entry = {
    id: `bm_${Date.now()}`,
    url,
    domain: detected.domain,
    name: (body.name || "").trim() || detected.name,
    color: detected.color,
    added_at: new Date().toISOString(),
  };
  list.unshift(entry);
  await saveBookmakers(env, list);
  return json({ ok: true, entry });
}

async function handleAdminBookmakersRemove(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }
  if (!body.id) return json({ error: "missing_id" }, 400);

  const list = await getBookmakers(env);
  const filtered = list.filter((b) => b.id !== body.id);
  if (filtered.length === list.length) return json({ error: "not_found" }, 404);

  await saveBookmakers(env, filtered);
  return json({ ok: true, removed: body.id });
}

async function handleExclusiveUnlocked(request, env) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");
  if (!token) return json({ error: "missing_token" }, 400);
  await maybePublishScheduled(env);

  const raw = await env.UNLOCKS.get(`exclusive-token:${token}`);
  if (!raw) return json({ error: "invalid_token" }, 403);
  const data = JSON.parse(raw);

  const slip = await getCurrentSlip(env);
  if (!slip || slip.slip_id !== data.slip_id) {
    return json({ ok: false, expired: true, note: "This slip has been replaced by a newer one — that purchase covered only its own slip." });
  }
  const bookmakers = await getBookmakers(env);
  const special_links = await getSpecialLinks(env);
  return json({ ok: true, slip, bookmakers, special_links });
}

async function handleExclusiveRestore(request, env) {
  const { searchParams } = new URL(request.url);
  const phone = normalizePhone(searchParams.get("phone"));
  if (!phone) return json({ error: "missing_phone" }, 400);
  await maybePublishScheduled(env);

  let raw = await env.UNLOCKS.get(`exclusive-phone:${phone}`);
  if (!raw) {
    const refId = await env.UNLOCKS.get(`pending-phone:exc:${phone}`);
    if (refId) {
      await resolvePendingByRef(env, refId);
      raw = await env.UNLOCKS.get(`exclusive-phone:${phone}`);
    }
  }
  if (!raw) return json({ status: "not_found" });
  const data = JSON.parse(raw);

  const slip = await getCurrentSlip(env);
  if (!slip || slip.slip_id !== data.slip_id) {
    return json({ status: "expired", note: "That payment was for an earlier slip." });
  }
  const bookmakers = await getBookmakers(env);
  const special_links = await getSpecialLinks(env);
  return json({ ok: true, token: data.token, slip, bookmakers, special_links });
}

// ---------------------------------------------------------------- admin


// ---- Screenshot -> slip legs (free Gemini vision). Needs secret GEMINI_API_KEY ----
const GEMINI_MODEL = "gemini-3.8-flash"; // change here if Google renames it
async function handleAdminExtractSlip(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY not set on the worker" }, 500);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const images = (Array.isArray(body.images) ? body.images : []).slice(0, 10);
  const parts = [];
  for (const img of images) {
    const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(img || "");
    if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }
  if (!parts.length) return json({ error: "no_valid_images" }, 400);
  const hint = String(body.hint || "").slice(0, 200);
  parts.push({ text:
    `Today is ${body.today || new Date().toISOString().slice(0, 10)} (East Africa Time). These are bookmaker screenshots (match pages or a betslip). ` +
    `Return a JSON array, one object per distinct match: {"match":"Home vs Away","league":"","kickoff":"YYYY-MM-DDTHH:MM","pick":"","odds":0.00}. ` +
    `Rules: dates on screen are day/month; choose the year so the date is the nearest upcoming one; kickoff is 24h time as shown. league = competition/country text shown, or "" if none. ` +
    `If a screenshot is a betslip or has a highlighted/selected outcome, use that as pick and odds. ` +
    (hint ? `Otherwise the pick wanted is: "${hint}" — find that market/outcome on the page (1=home win, X=draw, 2=away win; use the team name for 1/2, e.g. "Brooklyn FC to win") and use its exact odds. ` :
            `Otherwise use the 1X2 market favourite (lowest odds) as the pick. `) +
    `Copy odds exactly as shown. Use "" or null for anything not visible.` });
  const models = [GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest"];
  let text = "", errors = [];
  for (const model of [...new Set(models)]) {
    let resp;
    for (let attempt = 0; attempt < 2; attempt++) { // retry once if Google is momentarily busy
      resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0 } }),
      });
      if (resp.status !== 503 && resp.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (!resp.ok) {
      let msg = "";
      try { msg = (await resp.json()).error?.message || ""; } catch (e) {}
      errors.push(`${model}: ${resp.status} ${msg.slice(0, 160)}`);
      if (resp.status === 400 || resp.status === 401 || resp.status === 403) break; // key/request problem — other models won't help
      continue;
    }
    const data = await resp.json();
    text = ((data.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("");
    if (text) break;
    errors.push(`${model}: empty reply`);
  }
  if (!text) return json({ error: "vision_failed", detail: errors.join(" | ") }, 502);
  const mm = text.match(/\[[\s\S]*\]/);
  let legs = [];
  try { legs = JSON.parse(mm ? mm[0] : "[]"); } catch (e) {}
  return json({ legs });
}

async function handleAdminExclusiveSlip(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }

  const legs = Array.isArray(body.legs) ? body.legs : [];
  if (!legs.length) return json({ error: "no_legs_provided" }, 400);
  for (const l of legs) {
    if (!l.match || !l.pick) return json({ error: "each_leg_needs_match_and_pick" }, 400);
  }

  const slip = buildSlip({ ...body, legs });

  if (body.schedule === "tomorrow" || body.schedule === "day_after") {
    const forDate = eatDate(body.schedule === "tomorrow" ? 1 : 2);
    const list = (await getScheduled(env)).filter((x) => x.for_date !== forDate);
    list.push({ ...slip, for_date: forDate });
    await saveScheduled(env, list);
    return json({ ok: true, scheduled: true, for_date: forDate, slip_id: slip.slip_id });
  }

  await publishSlipNow(env, slip);
  return json({ ok: true, slip_id: slip.slip_id });
}

async function handleAdminExclusiveCurrentFull(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const slip = await getCurrentSlip(env);
  return json({ ok: true, slip });
}

async function handleAdminExclusiveArchiveCurrent(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const archived = await archiveCurrentSlip(env);
  if (!archived) return json({ error: "no_active_slip" }, 400);
  await env.UNLOCKS.delete("exclusive:current");
  return json({ ok: true, archived_slip_id: archived.slip_id });
}

async function handleAdminExclusiveGrade(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }

  if (!body.slip_id) return json({ error: "missing_slip_id" }, 400);

  const history = await getExclusiveHistory(env);
  const idx = history.findIndex((s) => s.slip_id === body.slip_id);
  if (idx === -1) return json({ error: "slip_not_found_in_history", note: "Only archived slips can be graded — publish a new slip or use /admin/exclusive-archive-current first." }, 404);

  const resultMap = {};
  (Array.isArray(body.legs) ? body.legs : []).forEach((l) => {
    resultMap[l.match] = l.result; // expected "win" or "loss"
  });

  history[idx] = {
    ...history[idx],
    legs: history[idx].legs.map((l) => ({ ...l, result: resultMap[l.match] ?? l.result ?? null })),
    overall_result: body.overall_result || null,
    graded_at: new Date().toISOString(),
  };

  await saveExclusiveHistory(env, history);
  return json({ ok: true, slip_id: body.slip_id });
}

async function handleAdminExclusiveHistoryDelete(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }
  if (!body.slip_id) return json({ error: "missing_slip_id" }, 400);

  const history = await getExclusiveHistory(env);
  const filtered = history.filter((s) => s.slip_id !== body.slip_id);
  if (filtered.length === history.length) return json({ error: "slip_not_found_in_history" }, 404);

  await saveExclusiveHistory(env, filtered);
  return json({ ok: true, deleted: body.slip_id });
}

async function handleAdminExclusiveHistoryRemoveLeg(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }
  if (!body.slip_id || !body.match) return json({ error: "missing_slip_id_or_match" }, 400);

  const history = await getExclusiveHistory(env);
  const idx = history.findIndex((s) => s.slip_id === body.slip_id);
  if (idx === -1) return json({ error: "slip_not_found_in_history" }, 404);

  const before = history[idx].legs.length;
  history[idx] = {
    ...history[idx],
    legs: history[idx].legs.filter((l) => l.match !== body.match),
  };
  if (history[idx].legs.length === before) return json({ error: "match_not_found_on_slip" }, 404);

  await saveExclusiveHistory(env, history);
  return json({ ok: true, slip_id: body.slip_id, remaining_legs: history[idx].legs.length });
}

// M-Pesa SMS text format, confirmed against a real confirmation message:
//   "UIH7L6RH5L Confirmed. KSH59.00 sent to KCB Paybill AC for account
//    1261386019 on 17/9/26 at 12:00 PM New M-PESA balance is KSH0.00..."
function parseMpesaSms(text) {
  const codeMatch = text.match(/^([A-Z0-9]{8,12})\s+Confirmed/i);
  const amountMatch = text.match(/KSH\s*([\d,]+(?:\.\d{1,2})?)\s+sent/i);
  if (!codeMatch || !amountMatch) return null;
  return {
    transactionCode: codeMatch[1].toUpperCase(),
    amount: parseFloat(amountMatch[1].replace(/,/g, "")),
  };
}

async function handleAdminSmsPaste(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }

  const text = body.message || "";
  const phoneHint = normalizePhone(body.phone || "");
  if (!text) return json({ error: "missing_message" }, 400);

  const parsed = parseMpesaSms(text);
  if (!parsed) return json({ error: "could_not_parse_message", note: "Paste the exact M-Pesa confirmation text." }, 400);

  const token = randomToken();
  const expiry = Date.now() + SUBSCRIPTION_DAYS * 24 * 60 * 60 * 1000;

  if (parsed.amount === KES_PRICE) {
    if (!phoneHint) return json({ error: "missing_phone", note: "Main subscription unlock needs the customer's phone number too." }, 400);
    const record = JSON.stringify({ token, expiry, phone: phoneHint, source: "admin-sms-paste", transactionCode: parsed.transactionCode });
    await env.UNLOCKS.put(`phone:${phoneHint}`, record, { expirationTtl: SUBSCRIPTION_DAYS * 86400 + 3600 });
    await env.UNLOCKS.put(`token:${token}`, record, { expirationTtl: SUBSCRIPTION_DAYS * 86400 + 3600 });
    await recordSale(env, parsed.transactionCode, "m", { plan: "weekly", name: "", phone: phoneHint, ref: "", code: parsed.transactionCode });
    return json({ ok: true, unlocked: "subscription", phone: phoneHint, transactionCode: parsed.transactionCode });
  }

  if (parsed.amount === EXCLUSIVE_PRICE) {
    if (!phoneHint) return json({ error: "missing_phone", note: "VIP Golden Slip unlock needs the customer's phone number too, so they can restore access themselves without a code." }, 400);
    const slip = await getCurrentSlip(env);
    if (!slip) return json({ error: "no_active_slip" }, 400);
    const record = JSON.stringify({ token, slip_id: slip.slip_id, phone: phoneHint, source: "admin-sms-paste", transactionCode: parsed.transactionCode });
    await env.UNLOCKS.put(`exclusive-token:${token}`, record, { expirationTtl: 30 * 86400 });
    await env.UNLOCKS.put(`exclusive-phone:${phoneHint}`, record, { expirationTtl: 30 * 86400 });
    let commission = null;
    const agentCode = (body.agent_code || "").trim();
    await recordSale(env, parsed.transactionCode, "m", { plan: "vip", name: "", phone: phoneHint, ref: agentCode.toUpperCase(), code: parsed.transactionCode });
    if (agentCode) commission = await creditAgentCommission(env, agentCode, phoneHint, { key: parsed.transactionCode, transactionCode: parsed.transactionCode, source: "admin-sms-paste" });
    return json({ ok: true, unlocked: "exclusive", commission, slip_id: slip.slip_id, phone: phoneHint, transactionCode: parsed.transactionCode, note: "No code needed — the customer can restore access themselves by entering that phone number on the VIP Golden Slip page." });
  }

  return json({ error: "amount_did_not_match_any_product", amount: parsed.amount, expected: [KES_PRICE, EXCLUSIVE_PRICE] }, 400);
}

// -------------------------------------------------------------------- PayHero
//
// Required secrets (Worker settings → Variables):
//   PAYHERO_AUTH_TOKEN     - exact Authorization header value from your
//                            PayHero dashboard (e.g. "Basic xxxxxxxx...")
//   PAYHERO_CHANNEL_ID     - from PayHero dashboard → Payment Channels
//   PAYHERO_WEBHOOK_SECRET - a long random string YOU generate
//   ADMIN_API_KEY          - a long random string YOU generate, separate
//                            from PAYHERO_WEBHOOK_SECRET, gates every
//                            /admin/* route for the admin panel

function payheroAuthHeader(env) {
  const raw = (env.PAYHERO_AUTH_TOKEN || "").trim();
  return raw.startsWith("Basic") ? raw : `Basic ${raw}`;
}

// Shared finalizers — used by BOTH the webhook (handlePayheroWebhook) and the
// direct-status fallback (handlePayheroCheck), so a payment gets unlocked the
// same way no matter which of the two paths notices it succeeded first.
// Real, recent unlocks for the "just unlocked" toast. First name only (as typed
// by the customer at checkout), newest first, capped at 20, shown for 24h.
async function recordRecentUnlock(env, name, kind) {
  try {
    const first = String(name || "").trim().split(/\s+/)[0].slice(0, 14);
    if (!first) return;
    const raw = await env.UNLOCKS.get("recent-unlocks");
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ first, kind, at: Date.now() });
    await env.UNLOCKS.put("recent-unlocks", JSON.stringify(list.slice(0, 20)));
  } catch (e) { /* cosmetic — never block a payment */ }
}

async function handleRecentUnlocks(env) {
  const raw = await env.UNLOCKS.get("recent-unlocks");
  const list = (raw ? JSON.parse(raw) : []).filter((x) => Date.now() - x.at < 24 * 3600 * 1000).slice(0, 8);
  return json({ ok: true, events: list.map((x) => ({ first: x.first, kind: x.kind, minutes_ago: Math.max(1, Math.round((Date.now() - x.at) / 60000)) })) });
}

// One permanent buyer row per sale, newest first. Details live in KV metadata,
// so the admin list needs no extra reads.
async function recordSale(env, id, via, sale) {
  try {
    const at = Number(String(id).split("_")[1]) || Date.now();
    await env.UNLOCKS.put(`sale:${1e13 - at}:${id}:${via}`, "1", { metadata: { at, ...sale } });
  } catch (e) { console.log("sale log error", String(e)); }
}

async function handleAdminSales(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const keys = [];
  let cursor;
  for (let page = 0; page < 10; page++) {
    const list = await env.UNLOCKS.list({ prefix: "sale:", cursor });
    keys.push(...list.keys);
    if (list.list_complete) break;
    cursor = list.cursor;
  }
  const byId = new Map();
  for (const k of keys) {
    const id = k.name.split(":").slice(0, 3).join(":");
    const old = byId.get(id);
    if (!old || (!old.code && k.metadata?.code)) byId.set(id, k.metadata);
  }
  const sales = [...byId.values()].filter(Boolean);
  const agents = {};
  for (const ref of new Set(sales.map((s) => s.ref).filter(Boolean))) {
    const raw = await env.UNLOCKS.get(`agent:${ref}`);
    if (raw) { const a = JSON.parse(raw); agents[ref] = { name: a.name, phone: a.phone }; }
  }
  return json({ sales, agents });
}

async function finalizeSubscriptionUnlock(env, pending, { phone, transactionCode, source } = {}) {
  if (pending.kind === "jackpot") return finalizeJackpot(env, pending, { phone, transactionCode });
  const finalPhone = normalizePhone(phone) || pending.phone;
  const token = randomToken();
  const expiry = Date.now() + SUBSCRIPTION_DAYS * 24 * 60 * 60 * 1000;
  const record = JSON.stringify({
    token,
    expiry,
    phone: finalPhone,
    name: pending.name,
    source: source || "payhero",
    transactionCode: transactionCode || null,
  });
  const ttl = SUBSCRIPTION_DAYS * 86400 + 3600;
  await env.UNLOCKS.put(`token:${token}`, record, { expirationTtl: ttl });
  for (const ph of new Set([finalPhone, pending.phone].filter(Boolean))) {
    await env.UNLOCKS.put(`phone:${ph}`, record, { expirationTtl: ttl });
  }
  await recordSale(env, pending.externalRef || token, transactionCode ? "w" : "p", { plan: "weekly", name: pending.name || "", phone: finalPhone, ref: pending.ref || "", code: transactionCode || "" });
  await recordRecentUnlock(env, pending.name, "subscription");
  return { token, expiry };
}

// Credits one commission to an agent, exactly once per payment key (so the
// webhook and the poll fallback can both run without double-paying).
async function creditAgentCommission(env, code, customerPhone, { key, transactionCode, source } = {}) {
  code = (code || "").trim().toUpperCase();
  const agentRaw = await env.UNLOCKS.get(`agent:${code}`);
  if (!agentRaw) return { credited: false, reason: "unknown_agent" };
  const agent = JSON.parse(agentRaw);

  const dedupe = key ? `agent-credit:${key}` : null;
  if (dedupe && (await env.UNLOCKS.get(dedupe))) return { credited: false, reason: "already_credited" };
  if (dedupe) await env.UNLOCKS.put(dedupe, code, { expirationTtl: 90 * 86400 });

  const fresh = JSON.parse((await env.UNLOCKS.get(`agent:${code}`)) || agentRaw);
  fresh.balance = (fresh.balance || 0) + AGENT_COMMISSION_KES;
  fresh.lastReferralAt = Date.now();
  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify(fresh));
  await env.UNLOCKS.put(
    `agent-txn:${code}:${Date.now()}`,
    JSON.stringify({ amount: AGENT_COMMISSION_KES, phone: normalizePhone(customerPhone), date: Date.now(), transactionCode: transactionCode || null, source: source || "payment" })
  );
  return { credited: true };
}

async function finalizeExclusiveUnlock(env, pending, { phone, transactionCode, source } = {}) {
  const finalPhone = normalizePhone(phone) || pending.phone;
  const token = randomToken();
  const record = JSON.stringify({
    token,
    slip_id: pending.slip_id,
    phone: finalPhone,
    name: pending.name,
    source: source || "payhero",
    transactionCode: transactionCode || null,
  });
  await env.UNLOCKS.put(`exclusive-token:${token}`, record, { expirationTtl: 30 * 86400 });
  for (const ph of new Set([finalPhone, pending.phone].filter(Boolean))) {
    await env.UNLOCKS.put(`exclusive-phone:${ph}`, record, { expirationTtl: 30 * 86400 });
  }
  await recordSale(env, pending.externalRef || token, transactionCode ? "w" : "p", { plan: "vip", name: pending.name || "", phone: finalPhone, ref: pending.ref || "", code: transactionCode || "" });
  await recordRecentUnlock(env, pending.name, "exclusive");

  // M.O.A.P agent commission — credited here (not in the webhook) so it
  // fires the same way whether the webhook or the payhero-check poll
  // fallback is the one that finalizes this payment.
  // Every VIP payment leaves a 90-day trail (with or without a referral code),
  // so a "my commission is missing" claim can be checked afterwards.
  let outcome = { credited: false, reason: "no_ref_code" };
  if (pending.ref) {
    try {
      outcome = await creditAgentCommission(env, pending.ref, finalPhone, { key: pending.externalRef || transactionCode, transactionCode });
    } catch (e) { outcome = { credited: false, reason: String(e) }; }
  }
  const entry = JSON.stringify({ ref: pending.ref || null, phone: finalPhone, at: Date.now(), source: source || "payhero", transactionCode: transactionCode || null, ...outcome });
  console.log("commission", entry);
  try {
    await env.UNLOCKS.put(`commission-log:${Date.now()}:${finalPhone}`, entry, { expirationTtl: 90 * 86400 });
  } catch (e) { console.log("commission log error", String(e)); }

  return { token };
}

// Direct status pull from PayHero — independent of whether the webhook ever
// reaches us. Used as a fallback by handlePayheroCheck whenever a reference
// is still sitting "pending" so a missed/misconfigured webhook doesn't leave
// the customer stuck waiting for a manual unlock.
async function checkPayheroTransactionStatus(env, reference) {
  const resp = await fetch(
    `https://backend.payhero.co.ke/api/v2/transaction-status?reference=${encodeURIComponent(reference)}`,
    { headers: { Authorization: payheroAuthHeader(env) } }
  );
  const data = await resp.json().catch(() => null);
  if (!resp.ok || !data) return null;
  return data; // { success, status: "QUEUED" | "SUCCESS" | "FAILED", reference, CheckoutRequestID }
}

/* ---------- Jackpots ---------- */
const JACKPOTS = {
  "sp-mega": { brand: "sportpesa", title: "SportPesa Mega Jackpot Pro", price: 499, size: 17 },
  "sp-jp": { brand: "sportpesa", title: "SportPesa Jackpot", price: 300, size: 13 },
  "mz": { brand: "mozzart", title: "Mozzart Weekly Jackpot", price: 299 },
};
const BUNDLE = { id: "sp-both", ids: ["sp-mega", "sp-jp"], price: 700, title: "Both SportPesa Jackpots" };
const SP_FEED = "https://jackpot-offer-api.ke.sportpesa.com/api/jackpots/active";

async function readJackpot(env, id) {
  const raw = await env.UNLOCKS.get(`jackpot:${id}`);
  return raw ? JSON.parse(raw) : { games: [], picks: [], prize: "", round: "" };
}
const jackpotReady = (j) => j.games.length > 0 && j.picks.length === j.games.length && j.picks.every(Boolean) && (!j.close || Date.now() < j.close);

// Finds every object holding a list of fixtures, whatever wraps it.
function findRounds(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node.events) && node.events[0]?.competitorHome) out.push(node);
  else for (const v of Object.values(node)) findRounds(v, out);
  return out;
}

function withGames(old, games) {
  const round = games.map((g) => `${g.h}-${g.a}`).join("|");
  if (round === old.round) return { ...old, games };
  return { ...old, games, round, picks: [] }; // new round: old picks no longer apply
}

async function syncSportPesa(env, force) {
  if (!force && await env.UNLOCKS.get("jackpot-synced")) return "recent";
  await env.UNLOCKS.put("jackpot-synced", "1", { expirationTtl: 1800 });
  try {
    const resp = await fetch(SP_FEED, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" } });
    if (!resp.ok) return `SportPesa answered ${resp.status}`;
    let found = 0;
    for (const r of findRounds(await resp.json())) {
      const id = Object.keys(JACKPOTS).find((k) => JACKPOTS[k].size === r.events.length);
      if (!id) continue;
      const games = r.events.map((e) => {
        const when = Date.parse(e.date || e.kickoff || e.utcKickOffTime || "") || 0;
        return { h: String(e.competitorHome), a: String(e.competitorAway), t: when };
      });
      const old = await readJackpot(env, id);
      if (old.manual && old.close > Date.now()) continue; // don't overwrite the specialist's slip
      const j = withGames(old, games);
      const times = games.map((g) => g.t).filter(Boolean);
      if (times.length) j.close = Math.min(...times);
      const prize = Object.entries(r).filter(([k, v]) => /amount|prize/i.test(k) && Number(v) > 0).map(([, v]) => Number(v));
      if (prize.length) j.prize = `KSh ${Math.max(...prize).toLocaleString("en-KE")}`;
      await env.UNLOCKS.put(`jackpot:${id}`, JSON.stringify(j));
      found++;
    }
    return found ? `Synced ${found} SportPesa jackpot(s)` : "Feed format not recognised";
  } catch (e) {
    console.log("jackpot sync error", String(e));
    return "Could not reach SportPesa";
  }
}

async function handleJackpots(request, env) {
  const out = [];
  for (const [id, cfg] of Object.entries(JACKPOTS)) {
    const j = await readJackpot(env, id);
    const live = j.games.length > 0 && j.picks.length === j.games.length && j.picks.every(Boolean);
    out.push({ id, ...cfg, games: live ? j.games : [], prize: live ? j.prize : "", close: live ? j.close || 0 : 0, ready: jackpotReady(j) });
  }
  return json({ jackpots: out });
}

async function handleJackpotPicks(url, env) {
  const raw = await env.UNLOCKS.get(`jp-token:${url.searchParams.get("token") || ""}`);
  if (!raw) return json({ error: "not_unlocked" }, 403);
  const rec = JSON.parse(raw);
  const id = rec.rounds ? url.searchParams.get("id") : rec.id;
  const round = rec.rounds ? rec.rounds[id] : rec.round;
  if (!round) return json({ error: "not_unlocked" }, 403);
  const j = await readJackpot(env, id);
  const snap = j.round === round && j.picks.length ? j : JSON.parse((await env.UNLOCKS.get(`jp-snap:${id}:${JSON.stringify({ id, round }).length}:${await sha(round)}`)) || "null");
  if (!snap) return json({ error: "not_unlocked" }, 403);
  return json({ id, games: snap.games, picks: snap.picks });
}

async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function finalizeJackpot(env, pending, { phone, transactionCode } = {}) {
  const token = randomToken();
  const expiry = Date.now() + 14 * 86400000;
  const finalPhone = phone || pending.phone;
  const opts = { expirationTtl: 14 * 86400 };
  await env.UNLOCKS.put(`jp-token:${token}`, JSON.stringify(pending.slip_id === BUNDLE.id ? { rounds: pending.round } : { id: pending.slip_id, round: pending.round }), opts);
  if (transactionCode) await env.UNLOCKS.put(`jp-code:${transactionCode.toUpperCase()}`, JSON.stringify({ token, phone: finalPhone, id: pending.slip_id }), opts);
  await recordSale(env, pending.externalRef || token, transactionCode ? "w" : "p", { plan: "jackpot", item: pending.slip_id === BUNDLE.id ? BUNDLE.title : JACKPOTS[pending.slip_id]?.title, name: pending.name || "", phone: finalPhone, ref: pending.ref || "", code: transactionCode || "" });
  return { token, expiry };
}

// Restoring needs the phone AND the M-Pesa code, so a number alone is not enough.
async function handleJackpotRestore(request, env) {
  const body = await request.json().catch(() => ({}));
  const phone = normalizePhone(body.phone);
  if (!phone) return json({ error: "missing_phone" }, 400);
  if (await tooMany(env, `jpr:${phone}`, 6, 900)) return json({ error: "too_many_attempts" }, 429);
  const rec = JSON.parse((await env.UNLOCKS.get(`jp-code:${String(body.code || "").trim().toUpperCase()}`)) || "null");
  if (!rec || normalizePhone(rec.phone) !== phone) {
    // One-time unlock opened by the admin for this number.
    const grant = JSON.parse((await env.UNLOCKS.get(`jp-grant:${phone}`)) || "null");
    if (!grant) return json({ error: "not_found" }, 404);
    await env.UNLOCKS.delete(`jp-grant:${phone}`);
    return json(grant);
  }
  return json({ token: rec.token, id: rec.id });
}

async function handleAdminJackpotUnlock(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const phone = normalizePhone(body.phone);
  if (!phone) return json({ error: "That phone number is not valid" }, 400);
  const ids = body.jackpot === BUNDLE.id ? BUNDLE.ids : [body.jackpot];
  const rounds = {};
  for (const id of ids) {
    const j = JACKPOTS[id] && await readJackpot(env, id);
    if (!j || !j.games.length || j.picks.length !== j.games.length || !j.picks.every(Boolean)) return json({ error: "That jackpot is not published" }, 400);
    rounds[id] = j.round;
  }
  const round = body.jackpot === BUNDLE.id ? rounds : rounds[body.jackpot];
  const { token } = await finalizeJackpot(env, { slip_id: body.jackpot, round, phone, name: "Admin unlock" });
  await env.UNLOCKS.put(`jp-grant:${phone}`, JSON.stringify({ token, id: body.jackpot }), { expirationTtl: 172800 });
  return json({ ok: true, message: "Unlocked. Customer taps Already paid? Restore and enters this number (valid 48 hours, once)." });
}

async function handleAdminJackpotRead(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  if (!env.GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY not set on the worker" }, 500);
  const body = await request.json().catch(() => ({}));
  const parts = (Array.isArray(body.images) ? body.images : []).slice(0, 10)
    .map((img) => /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(img || "")).filter(Boolean)
    .map((m) => ({ inline_data: { mime_type: m[1], data: m[2] } }));
  if (!parts.length) return json({ error: "no_valid_images" }, 400);
  parts.push({ text: `These are screenshots of one football jackpot, in order. Today is ${new Date().toISOString().slice(0, 10)}. Return JSON only: {"prize":"KSh 0","games":[{"number":1,"home":"","away":"","league":"","kickoff":"YYYY-MM-DDTHH:MM","odds":["","",""],"pick":"","score":""}]}. Each match once (screenshots may overlap). odds are home, draw, away. pick is ONLY the outcome button visibly highlighted or selected: 1 (home), X (draw), 2 (away), or 1X, X2, 12 if two are highlighted; "" if none is. score is the final result like 2:1, "" if not shown. Times are East Africa Time, dates are day/month. Never guess.` });
  let data = null, last = "";
  for (const model of [GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest"]) {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } }),
    });
    if (!resp.ok) { last = `${model}: ${resp.status}`; continue; }
    const out = await resp.json();
    try { data = JSON.parse(out.candidates[0].content.parts.map((p) => p.text || "").join("")); break; } catch (e) { last = "unreadable reply"; }
  }
  if (!data?.games?.length) return json({ error: `Could not read the screenshot (${last || "no games found"})` }, 502);
  const games = data.games.filter((g) => g.home && g.away).map((g) => ({
    h: String(g.home), a: String(g.away), l: String(g.league || ""), t: Date.parse(`${g.kickoff}:00+03:00`) || 0,
    o: Array.isArray(g.odds) ? g.odds.slice(0, 3).map(String) : [], pick: String(g.pick || "").toUpperCase(), score: String(g.score || ""),
  }));
  return json({ games, prize: String(data.prize || "") });
}

const sameTeam = (x, y) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "") === String(y).toLowerCase().replace(/[^a-z0-9]/g, "");
const isHit = (pick, score) => {
  const m = /^(\d+)\s*[:\-]\s*(\d+)$/.exec(score || "");
  if (!m) return null;
  return pick.includes(+m[1] > +m[2] ? "1" : +m[1] < +m[2] ? "2" : "X");
};

async function handleAdminJackpot(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  if (!JACKPOTS[body.id]) return json({ error: "unknown_jackpot" }, 400);
  let j = await readJackpot(env, body.id);
  j.history = j.history || [];
  if (body.load) return json({ jackpot: j });
  const save = () => env.UNLOCKS.put(`jackpot:${body.id}`, JSON.stringify(j));

  if (body.remove) {
    // Buyers keep their picks: the sold snapshot is stored separately.
    j = { games: [], picks: [], prize: "", round: "", history: j.history.filter((r) => r.round !== j.round) };
    await save();
    return json({ message: "Jackpot slip deleted.", jackpot: j });
  }

  if (body.results) {
    const found = (g) => body.results.find((r) => sameTeam(r.h, g.h) && sameTeam(r.a, g.a) && r.score);
    const best = j.history.map((r) => [r.games.filter(found).length, r]).sort((a, b) => b[0] - a[0])[0];
    if (!best || !best[0]) return json({ error: "These results do not match any published round" }, 400);
    const round = best[1];
    round.games.forEach((g) => { const r = found(g); if (r) g.score = r.score; });
    await save();
    return json({ message: `Results saved for ${best[0]} of ${round.games.length} games`, jackpot: j });
  }

  const games = (Array.isArray(body.games) ? body.games : []).filter((g) => g.h && g.a)
    .map((g) => ({ h: String(g.h), a: String(g.a), l: String(g.l || ""), t: Number(g.t) || 0, o: g.o || [] }));
  if (!games.length) return json({ error: "No games to publish" }, 400);
  const picks = body.games.filter((g) => g.h && g.a).map((g) => (/^(1|X|2|1X|X2|12)$/.test(g.pick) ? g.pick : ""));
  if (!picks.every(Boolean)) return json({ error: "Every game needs a pick before publishing" }, 400);
  j = withGames(j, games);
  j.picks = picks;
  j.manual = true;
  j.prize = String(body.prize || "").trim();
  const starts = games.map((g) => g.t).filter(Boolean);
  j.close = Number(body.close) || (starts.length ? Math.min(...starts) : 0);
  const complete = picks.every(Boolean);
  if (complete) {
    const key = JSON.stringify({ id: body.id, round: j.round });
    await env.UNLOCKS.put(`jp-snap:${body.id}:${key.length}:${await sha(j.round)}`, JSON.stringify({ games, picks }), { expirationTtl: 30 * 86400 });
    j.history = [{ round: j.round, at: Date.now(), games: games.map((g, i) => ({ h: g.h, a: g.a, pick: picks[i] })) }, ...j.history.filter((r) => r.round !== j.round)].slice(0, 12);
  }
  await save();
  return json({ message: complete ? "Published. Customers can now buy." : "Saved as draft. Choose every pick to start selling.", jackpot: j });
}

async function handlePayheroInitiate(request, env) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }

  const phone = normalizePhone(body.phone);
  if (!phone) return json({ error: "missing_phone" }, 400);
  const name = (body.name || "").trim() || null;
  const kind = body.kind === "exclusive" ? "exclusive" : body.kind === "jackpot" ? "jackpot" : "subscription";
  const ref = (body.ref || "").trim().toUpperCase() || null; // agent referral code, if any

  if (!env.PAYHERO_AUTH_TOKEN || !env.PAYHERO_CHANNEL_ID) {
    return json({ error: "server_misconfigured", detail: "PayHero credentials not set" }, 500);
  }
  if (!env.PAYHERO_WEBHOOK_SECRET) {
    return json({ error: "server_misconfigured", detail: "PAYHERO_WEBHOOK_SECRET not set" }, 500);
  }

  if (kind === "exclusive") await maybePublishScheduled(env);
  let amount = KES_PRICE;
  let slipId = null;
  let desc = "MoneyOdds 7-day access";

  if (kind === "exclusive") {
    const slip = await getCurrentSlip(env);
    if (!slip) return json({ error: "no_active_slip" }, 400);
    amount = EXCLUSIVE_PRICE;
    slipId = slip.slip_id;
    desc = "MoneyOdds Exclusive slip";
  }

  let round = null;
  if (kind === "jackpot" && body.jackpot === BUNDLE.id) {
    round = {};
    for (const id of BUNDLE.ids) {
      const j = await readJackpot(env, id);
      if (!jackpotReady(j)) return json({ error: "jackpot_not_ready" }, 400);
      round[id] = j.round;
    }
    amount = BUNDLE.price;
    slipId = BUNDLE.id;
    desc = BUNDLE.title;
  } else if (kind === "jackpot") {
    const cfg = JACKPOTS[body.jackpot];
    const j = cfg && await readJackpot(env, body.jackpot);
    if (!j || !jackpotReady(j)) return json({ error: "jackpot_not_ready" }, 400);
    amount = cfg.price;
    slipId = body.jackpot;
    round = j.round;
    desc = cfg.title;
  }

  if (await tooMany(env, `stk:${phone}`, 3, 120)) return json({ error: "too_many_requests" }, 429);

  const externalRef = `moneyodds_${Date.now()}_${randomId(4)}`;

  const resp = await fetch("https://backend.payhero.co.ke/api/v2/payments", {
    method: "POST",
    headers: {
      Authorization: payheroAuthHeader(env),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount,
      phone_number: phone,
      channel_id: Number(env.PAYHERO_CHANNEL_ID),
      provider: "m-pesa",
      external_reference: externalRef,
      customer_name: name || "MoneyOdds customer",
      callback_url: `${new URL(request.url).origin}/payhero-webhook?key=${env.PAYHERO_WEBHOOK_SECRET}`,
    }),
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok) {
    console.log("payhero error", JSON.stringify(data));
    return json({ error: "payhero_request_failed" }, 502);
  }

  await env.UNLOCKS.put(
    `payhero-pending:${externalRef}`,
    JSON.stringify({ status: "pending", phone, name, kind, slip_id: slipId, round, amount, ref, externalRef, payheroRef: data?.reference || null }),
    { expirationTtl: 86400 }
  );
  await env.UNLOCKS.put(`pending-phone:${kind === "exclusive" ? "exc" : kind === "jackpot" ? "jp" : "sub"}:${phone}`, externalRef, { expirationTtl: 86400 });

  return json({ ok: true, externalReference: externalRef });
}

async function handlePayheroWebhook(request, env) {
  const url = new URL(request.url);
  if (!env.PAYHERO_WEBHOOK_SECRET || url.searchParams.get("key") !== env.PAYHERO_WEBHOOK_SECRET) {
    return json({ error: "unauthorized" }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "invalid_json_body" }, 400);
  }

  const r = body.response || {};
  const externalRef = r.ExternalReference;
  if (!externalRef) return json({ ok: true, ignored: true });

  const pendingRaw = await env.UNLOCKS.get(`payhero-pending:${externalRef}`);
  if (!pendingRaw) {
    return json({ error: "no_matching_pending_request" }, 404);
  }
  const pending = JSON.parse(pendingRaw);

  if (r.Status !== "Success" || Number(r.ResultCode) !== 0) {
    await env.UNLOCKS.put(`payhero-pending:${externalRef}`, JSON.stringify({ ...pending, status: "failed" }), { expirationTtl: 600 });
    return json({ ok: true, status: "failed" });
  }

  if (Number(r.Amount) !== Number(pending.amount)) {
    return json({ ok: true, ignored: true, note: "Amount mismatch — not unlocking." });
  }

  const phone = normalizePhone(r.Phone) || pending.phone;

  // The direct-status poll in handlePayheroCheck may have already finalized
  // this same reference (e.g. it noticed success a couple seconds before
  // this webhook arrived) — if so, leave its result alone rather than
  // minting a second token for the same payment.
  const alreadyRaw = await env.UNLOCKS.get(`payhero-pending:${externalRef}`);
  const already = alreadyRaw ? JSON.parse(alreadyRaw) : null;
  if (already && already.status === "complete") {
    return json({ ok: true, unlocked: true, kind: already.kind, already_finalized: true });
  }

  if (pending.kind === "exclusive") {
    const { token } = await finalizeExclusiveUnlock(env, pending, { phone, transactionCode: r.MpesaReceiptNumber, source: "payhero-webhook" });
    await env.UNLOCKS.put(`payhero-pending:${externalRef}`, JSON.stringify({ status: "complete", token, kind: "exclusive", slip_id: pending.slip_id }), { expirationTtl: 86400 });
    return json({ ok: true, unlocked: true, kind: "exclusive" });
  }

  const { token, expiry } = await finalizeSubscriptionUnlock(env, pending, { phone, transactionCode: r.MpesaReceiptNumber, source: "payhero-webhook" });
  await env.UNLOCKS.put(`payhero-pending:${externalRef}`, JSON.stringify({ status: "complete", token, expiry, kind: "subscription" }), { expirationTtl: 86400 });

  return json({ ok: true, unlocked: true, kind: "subscription" });
}

// Resolves one pending payment: returns it as-is if already settled,
// otherwise asks PayHero directly and finalizes on SUCCESS.
async function resolvePendingByRef(env, ref) {
  const raw = await env.UNLOCKS.get(`payhero-pending:${ref}`);
  if (!raw) return null;
  const pending = JSON.parse(raw);
  if (pending.status === "complete" || pending.status === "failed") return pending;

  const statusResp = await checkPayheroTransactionStatus(env, pending.payheroRef || ref).catch(() => null);
  if (!statusResp) return pending;

  if (statusResp.status === "SUCCESS") {
    let updated;
    if (pending.kind === "exclusive") {
      const { token } = await finalizeExclusiveUnlock(env, pending, { source: "payhero-poll", transactionCode: statusResp.provider_reference });
      updated = { status: "complete", token, kind: "exclusive", slip_id: pending.slip_id };
    } else {
      const { token, expiry } = await finalizeSubscriptionUnlock(env, pending, { source: "payhero-poll", transactionCode: statusResp.provider_reference });
      updated = { status: "complete", token, expiry, kind: "subscription" };
    }
    await env.UNLOCKS.put(`payhero-pending:${ref}`, JSON.stringify(updated), { expirationTtl: 86400 });
    return updated;
  }
  if (statusResp.status === "FAILED") {
    const updated = { ...pending, status: "failed" };
    await env.UNLOCKS.put(`payhero-pending:${ref}`, JSON.stringify(updated), { expirationTtl: 600 });
    return updated;
  }
  return pending;
}

async function handlePayheroCheck(request, env) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get("ref");
  if (!ref) return json({ error: "missing_ref" }, 400);
  const result = await resolvePendingByRef(env, ref);
  return json(result || { status: "pending" });
}


// ============================================================================
// M.O.A.P — Money Odds Agent Portal
// Agent application/approval, password login, dashboard, and withdrawal
// requests. Reuses the existing UNLOCKS namespace. New key prefixes:
//   agent-app:<applicationId>          application record
//   agent-app-phone:<phone>            blocks duplicate applications
//   agent:<code>                       approved agent (name, phone, balance, password)
//   agent-session:<token>              30-day login session -> { code }
//   agent-txn:<code>:<timestamp>       one line per credited commission
//   agent-withdrawal:<id>              withdrawal request (pending | paid)
//   agent-withdrawal-pending:<code>    marker: agent has one open request
// ============================================================================

const AGENT_COMMISSION_KES = 40;
const AGENT_MIN_PAYOUT_KES = 200; // adjust to whatever minimum you want

function randomId(len = 16) {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Sequential codes: MODE001, MODE002, ... MODE999, then MODE1000 onward (the
// number simply grows past 3 digits rather than wrapping back to 001, so it
// never collides with an earlier code).
async function generateUniqueAgentCode(env) {
  // Not a true atomic counter (KV has no increment primitive) — fine for
  // this use case since approvals happen one at a time by hand, but if two
  // approvals were ever submitted in the same instant, both could read the
  // same counter value. The collision check below catches that: if the
  // resulting code already exists, it just tries the next number instead.
  const raw = await env.UNLOCKS.get("agent-code-counter");
  let next = raw ? parseInt(raw, 10) + 1 : 1;

  for (let i = 0; i < 5; i++) {
    const candidate = `MODE${String(next).padStart(3, "0")}`;
    if (!(await env.UNLOCKS.get(`agent:${candidate}`))) {
      await env.UNLOCKS.put("agent-code-counter", String(next));
      return candidate;
    }
    next++;
  }
  throw new Error("could_not_generate_unique_agent_code");
}

// PBKDF2-SHA256 via the Workers runtime's built-in Web Crypto.
async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(saltHex), iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function setAgentPassword(agent, password) {
  const salt = randomId(16);
  agent.passwordSalt = salt;
  agent.passwordHash = await hashPassword(password, salt);
}

async function verifyAgentPassword(agent, password) {
  if (!agent.passwordHash || !agent.passwordSalt) return false;
  return (await hashPassword(password, agent.passwordSalt)) === agent.passwordHash;
}

async function createAgentSession(env, code) {
  const token = randomId(24);
  await env.UNLOCKS.put(`agent-session:${token}`, JSON.stringify({ code }), { expirationTtl: 30 * 86400 });
  return token;
}

async function getAgentFromSession(request, env) {
  const token = request.headers.get("x-agent-token");
  if (!token) return null;
  const raw = await env.UNLOCKS.get(`agent-session:${token}`);
  if (!raw) return null;
  const { code } = JSON.parse(raw);
  const agentRaw = await env.UNLOCKS.get(`agent:${code}`);
  return agentRaw ? JSON.parse(agentRaw) : null;
}

async function handleAgentApply(request, env) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }

  // One unified public link (/agents) — no invite keys. Admin approval is the gate.
  const phone = normalizePhone(body.phone);
  const name = (body.name || "").trim().slice(0, 80);
  const town = (body.town || body.county || "").trim().slice(0, 80);
  const whatsapp = normalizePhone(body.whatsapp || "") || null;
  if (!phone || phone.length < 11 || !name || !town) return json({ error: "missing_required_fields" }, 400);

  // One application per phone — unless the earlier one was rejected/terminated.
  const dupKey = `agent-app-phone:${phone}`;
  const prevId = await env.UNLOCKS.get(dupKey);
  if (prevId) {
    const prevRaw = await env.UNLOCKS.get(`agent-app:${prevId}`);
    const prev = prevRaw ? JSON.parse(prevRaw) : null;
    if (prev && prev.status !== "rejected" && prev.status !== "terminated") {
      return json({ error: "duplicate_application", status: prev.status }, 409);
    }
  }

  // Auto-approve: the agent gets a code straight away, no manual verification.
  const applicationId = randomId(12);
  const code = await generateUniqueAgentCode(env);
  const record = { applicationId, status: "approved", code, name, phone, whatsapp, county: town, createdAt: Date.now(), approvedAt: Date.now() };
  await env.UNLOCKS.put(`agent-app:${applicationId}`, JSON.stringify(record));
  await env.UNLOCKS.put(dupKey, applicationId);
  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify({
    code, applicationId, name, phone, whatsapp, county: town, status: "active", balance: 0, createdAt: Date.now(),
  }));
  return json({ ok: true, applicationId, status: "approved", code, link: agentLink(code) });
}

async function handleAgentStatus(request, env) {
  const { searchParams } = new URL(request.url);
  let id = searchParams.get("id");
  const phoneQ = normalizePhone(searchParams.get("phone") || "");
  if (!id && phoneQ) id = await env.UNLOCKS.get(`agent-app-phone:${phoneQ}`);
  if (!id) return phoneQ ? json({ status: "not_found" }) : json({ error: "missing_id" }, 400);

  const raw = await env.UNLOCKS.get(`agent-app:${id}`);
  if (!raw) return json({ status: "not_found" });
  const app = JSON.parse(raw);
  if (app.status === "terminated") return json({ status: "terminated", reason: app.reason || null });

  if (app.status === "approved") {
    const agentRaw = await env.UNLOCKS.get(`agent:${app.code}`);
    const agent = agentRaw ? JSON.parse(agentRaw) : null;
    return json({ status: "approved", code: app.code, passwordSet: !!(agent && agent.passwordHash) });
  }
  if (app.status === "rejected") return json({ status: "rejected", reason: app.reason || null });
  return json({ status: "pending" });
}

async function handleAgentSetPassword(request, env) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const code = (body.code || "").trim().toUpperCase();
  const phone = normalizePhone(body.phone);
  const password = body.password || "";
  if (!code || !phone || password.length < 6) return json({ error: "invalid_input" }, 400);

  const raw = await env.UNLOCKS.get(`agent:${code}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const agent = JSON.parse(raw);
  if (agent.phone !== phone) return json({ error: "phone_mismatch" }, 403);
  if (agent.passwordHash) return json({ error: "password_already_set" }, 409);

  await setAgentPassword(agent, password);
  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify(agent));
  return json({ ok: true });
}

// Forgot password: the agent asks for a reset (code + phone must match), the
// admin sees the request and issues a one-time reset code, the agent then
// chooses a new password with it.
async function handleAgentForgot(request, env) {
  const body = await request.json().catch(() => ({}));
  const code = (body.code || "").trim().toUpperCase();
  const phone = normalizePhone(body.phone || "");
  if (!code || !phone) return json({ error: "invalid_input" }, 400);
  const raw = await env.UNLOCKS.get(`agent:${code}`);
  if (!raw || normalizePhone(JSON.parse(raw).phone) !== phone) return json({ error: "details_do_not_match" }, 403);
  await env.UNLOCKS.put(`agent-reset-request:${code}`, JSON.stringify({ at: Date.now() }), { expirationTtl: 14 * 86400 });
  return json({ ok: true });
}

async function handleAdminAgentResetPassword(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const code = (body.code || "").trim().toUpperCase();
  if (!code || !(await env.UNLOCKS.get(`agent:${code}`))) return json({ error: "not_found" }, 404);
  const resetCode = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  await env.UNLOCKS.put(`agent-reset:${code}`, JSON.stringify({ resetCode, at: Date.now() }), { expirationTtl: 2 * 86400 });
  await env.UNLOCKS.delete(`agent-reset-request:${code}`);
  return json({ ok: true, code, resetCode });
}

async function handleAgentResetPassword(request, env) {
  const body = await request.json().catch(() => ({}));
  const code = (body.code || "").trim().toUpperCase();
  const resetCode = String(body.reset_code || "").trim();
  const password = body.password || "";
  if (!code || !resetCode || password.length < 6) return json({ error: "invalid_input" }, 400);
  if (await tooMany(env, `reset:${code}`, 5, 3600)) return json({ error: "too_many_attempts" }, 429);
  const rec = await env.UNLOCKS.get(`agent-reset:${code}`);
  if (!rec || JSON.parse(rec).resetCode !== resetCode) return json({ error: "invalid_reset_code" }, 403);
  const raw = await env.UNLOCKS.get(`agent:${code}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const agent = JSON.parse(raw);
  await setAgentPassword(agent, password);
  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify(agent));
  await env.UNLOCKS.delete(`agent-reset:${code}`);
  return json({ ok: true });
}

async function handleAgentLogin(request, env) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const code = (body.code || "").trim().toUpperCase();
  const password = body.password || "";
  if (!code || !password) return json({ error: "missing_credentials" }, 400);
  if (await tooMany(env, `login:${code}`, 10, 900)) return json({ error: "too_many_attempts" }, 429);

  const raw = await env.UNLOCKS.get(`agent:${code}`);
  if (!raw) return json({ error: "invalid_credentials" }, 401);
  const agent = JSON.parse(raw);
  if (!(await verifyAgentPassword(agent, password))) return json({ error: "invalid_credentials" }, 401);
  if (await expireIfInactive(env, agent)) return json({ error: "terminated_inactive" }, 403);

  const token = await createAgentSession(env, code);
  return json({ ok: true, token });
}

async function handleAgentDashboard(request, env) {
  const agent = await getAgentFromSession(request, env);
  if (!agent) return json({ error: "unauthorized" }, 401);

  const referrals = [];
  let cursor;
  do {
    const page = await env.UNLOCKS.list({ prefix: `agent-txn:${agent.code}:`, cursor });
    for (const k of page.keys) {
      const raw = await env.UNLOCKS.get(k.name);
      if (raw) { const t = JSON.parse(raw); referrals.push({ phone: t.phone, amount: t.amount, date: t.date }); }
    }
    cursor = page.cursor;
  } while (cursor);
  referrals.sort((a, b) => b.date - a.date);

  const pendingMarker = await env.UNLOCKS.get(`agent-withdrawal-pending:${agent.code}`);

  return json({
    ok: true,
    name: agent.name,
    code: agent.code,
    balance: agent.balance || 0,
    minPayout: AGENT_MIN_PAYOUT_KES,
    withdrawalPending: !!pendingMarker,
    referrals,
  });
}

async function handleAgentWithdrawRequest(request, env) {
  const agent = await getAgentFromSession(request, env);
  if (!agent) return json({ error: "unauthorized" }, 401);

  const balance = agent.balance || 0;
  if (balance < AGENT_MIN_PAYOUT_KES) return json({ error: "below_minimum" }, 400);
  if (await env.UNLOCKS.get(`agent-withdrawal-pending:${agent.code}`)) return json({ error: "already_pending" }, 409);

  const id = randomId(10);
  const record = {
    id,
    code: agent.code,
    name: agent.name,
    phone: agent.phone,
    amount: balance,
    status: "pending",
    requestedAt: Date.now(),
  };
  await env.UNLOCKS.put(`agent-withdrawal:${id}`, JSON.stringify(record));
  await env.UNLOCKS.put(`agent-withdrawal-pending:${agent.code}`, id);
  return json({ ok: true, id });
}


async function handleAdminAgentInviteGenerate(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body = {};
  try { body = await request.json(); } catch (e) { /* label is optional, body may be empty */ }
  const token = randomId(12);
  const record = {
    token,
    label: (body.label || "").trim() || null,
    status: "unused",
    createdAt: Date.now(),
  };
  await env.UNLOCKS.put(`agent-invite:${token}`, JSON.stringify(record));
  return json({ ok: true, token, link: `${AGENT_PORTAL_SITE_BASE}/agents?key=${token}` });
}

async function handleAdminAgentInviteList(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const out = [];
  let cursor;
  do {
    const page = await env.UNLOCKS.list({ prefix: "agent-invite:", cursor });
    for (const k of page.keys) {
      const raw = await env.UNLOCKS.get(k.name);
      if (raw) out.push(JSON.parse(raw));
    }
    cursor = page.cursor;
  } while (cursor);
  out.sort((a, b) => b.createdAt - a.createdAt);
  return json({ ok: true, invites: out });
}


async function handleAdminAgentInviteDelete(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const token = (body.token || "").trim();
  if (!token) return json({ error: "missing_token" }, 400);

  const raw = await env.UNLOCKS.get(`agent-invite:${token}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const invite = JSON.parse(raw);
  if (invite.status !== "unused") return json({ error: "cannot_delete_used_invite" }, 409);

  await env.UNLOCKS.delete(`agent-invite:${token}`);
  return json({ ok: true });
}

async function handleAdminAgentList(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "pending";

  const out = [];
  if (status === "approved") {
    let cursor;
    do {
      const page = await env.UNLOCKS.list({ prefix: "agent:", cursor });
      for (const k of page.keys) {
        const raw = await env.UNLOCKS.get(k.name);
        if (raw) out.push(JSON.parse(raw));
      }
      cursor = page.cursor;
    } while (cursor);
    const live = [];
    for (const a of out) {
      if (await expireIfInactive(env, a)) continue;
      a.daysLeft = await agentDaysLeft(env, a);
      a.resetRequested = !!(await env.UNLOCKS.get(`agent-reset-request:${a.code}`));
      if (a.applicationId && (a.whatsapp === undefined || a.county === undefined)) {
        const appRaw = await env.UNLOCKS.get(`agent-app:${a.applicationId}`);
        if (appRaw) { const app = JSON.parse(appRaw); a.whatsapp = a.whatsapp ?? app.whatsapp ?? ""; a.county = a.county ?? app.county ?? ""; a.registeredAt = a.registeredAt || app.createdAt; }
      }
      delete a.passwordHash; delete a.passwordSalt;
      live.push(a);
    }
    out.length = 0; out.push(...live);
  } else {
    let cursor;
    do {
      const page = await env.UNLOCKS.list({ prefix: "agent-app:", cursor });
      for (const k of page.keys) {
        const raw = await env.UNLOCKS.get(k.name);
        if (raw) { const app = JSON.parse(raw); if (app.status === status) out.push(app); }
      }
      cursor = page.cursor;
    } while (cursor);
  }
  return json({ ok: true, applications: out });
}

const AGENT_PORTAL_SITE_BASE = "https://moneyoddspredictions.co.ke";
function agentLink(code) {
  return `${AGENT_PORTAL_SITE_BASE}/exclusive?ref=${code}`;
}

async function handleAdminAgentApprove(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const { applicationId } = body;
  if (!applicationId) return json({ error: "missing_application_id" }, 400);

  const raw = await env.UNLOCKS.get(`agent-app:${applicationId}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const app = JSON.parse(raw);
  if (app.status === "approved") return json({ ok: true, code: app.code, link: agentLink(app.code) });

  const code = await generateUniqueAgentCode(env);
  app.status = "approved";
  app.code = code;
  app.approvedAt = Date.now();
  await env.UNLOCKS.put(`agent-app:${applicationId}`, JSON.stringify(app));

  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify({
    code, applicationId, name: app.name, phone: app.phone, status: "active", balance: 0, createdAt: Date.now(),
  }));

  return json({ ok: true, code, link: agentLink(code) });
}

async function handleAdminAgentReject(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const { applicationId, reason } = body;
  if (!applicationId) return json({ error: "missing_application_id" }, 400);

  const raw = await env.UNLOCKS.get(`agent-app:${applicationId}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const app = JSON.parse(raw);
  app.status = "rejected";
  app.reason = (reason || "").trim() || null;
  await env.UNLOCKS.put(`agent-app:${applicationId}`, JSON.stringify(app));
  return json({ ok: true });
}

async function handleAdminAgentWithdrawals(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "pending";

  const out = [];
  let cursor;
  do {
    const page = await env.UNLOCKS.list({ prefix: "agent-withdrawal:", cursor });
    for (const k of page.keys) {
      if (k.name.startsWith("agent-withdrawal-pending:")) continue;
      const raw = await env.UNLOCKS.get(k.name);
      if (raw) { const wd = JSON.parse(raw); if (wd.status === status) out.push(wd); }
    }
    cursor = page.cursor;
  } while (cursor);
  out.sort((a, b) => a.requestedAt - b.requestedAt);
  return json({ ok: true, withdrawals: out });
}


// Shared by manual terminate and the 21-day inactivity rule. Deleting the
// agent record is what disables them: payments carrying this code find no
// agent to credit, and existing login sessions fail their next lookup.
async function terminateAgent(env, code, reason) {
  const raw = await env.UNLOCKS.get(`agent:${code}`);
  if (!raw) return false;
  const agent = JSON.parse(raw);
  await env.UNLOCKS.delete(`agent:${code}`);
  await env.UNLOCKS.delete(`agent-withdrawal-pending:${code}`);
  if (agent.applicationId) {
    const appRaw = await env.UNLOCKS.get(`agent-app:${agent.applicationId}`);
    if (appRaw) {
      const app = JSON.parse(appRaw);
      app.status = "terminated";
      app.reason = reason || null;
      app.terminatedAt = Date.now();
      await env.UNLOCKS.put(`agent-app:${agent.applicationId}`, JSON.stringify(app));
    }
  }
  return true;
}

async function handleAdminAgentTerminate(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const code = (body.code || "").trim().toUpperCase();
  if (!code) return json({ error: "missing_code" }, 400);
  if (!(await terminateAgent(env, code, "Terminated by admin"))) return json({ error: "not_found" }, 404);
  return json({ ok: true });
}

// ---- 21-day inactivity rule: an approved agent with no referral within
// 21 days of approval is terminated automatically. Existing agents get a
// fresh 21 days counted from the first run of this rule (no surprise purge).
const AGENT_INACTIVITY_DAYS = 21;

async function agentRuleStart(env) {
  let v = await env.UNLOCKS.get("agent-expiry-start");
  if (!v) { v = String(Date.now()); await env.UNLOCKS.put("agent-expiry-start", v); }
  return parseInt(v, 10);
}

async function agentHasProgress(env, agent) {
  if ((agent.balance || 0) > 0 || agent.lastReferralAt) return true;
  const page = await env.UNLOCKS.list({ prefix: `agent-txn:${agent.code}:`, limit: 1 });
  return page.keys.length > 0;
}

async function agentDaysLeft(env, agent) {
  if (await agentHasProgress(env, agent)) return null;
  const start = Math.max(agent.createdAt || 0, await agentRuleStart(env));
  return Math.max(0, Math.ceil((start + AGENT_INACTIVITY_DAYS * 86400000 - Date.now()) / 86400000));
}

async function expireIfInactive(env, agent) {
  const left = await agentDaysLeft(env, agent);
  if (left === 0) {
    await terminateAgent(env, agent.code, `No referrals within ${AGENT_INACTIVITY_DAYS} days`);
    return true;
  }
  return false;
}

async function expireInactiveAgents(env) {
  let cursor, count = 0;
  do {
    const page = await env.UNLOCKS.list({ prefix: "agent:", cursor });
    for (const k of page.keys) {
      const raw = await env.UNLOCKS.get(k.name);
      if (raw && (await expireIfInactive(env, JSON.parse(raw)))) count++;
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return count;
}

// Admin: take back commission credited by mistake.
async function handleAdminAgentDebit(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  const body = await request.json().catch(() => ({}));
  const code = String(body.code || "").trim().toUpperCase();
  const amount = Number(body.amount);
  const agent = JSON.parse((await env.UNLOCKS.get(`agent:${code}`)) || "null");
  if (!agent) return json({ error: "unknown_agent" }, 404);
  if (!Number.isInteger(amount) || amount <= 0) return json({ error: "invalid_amount" }, 400);
  if (amount > (agent.balance || 0)) return json({ error: `Balance is only Ksh ${agent.balance || 0}` }, 400);
  agent.balance -= amount;
  await env.UNLOCKS.put(`agent:${code}`, JSON.stringify(agent));
  await env.UNLOCKS.put(`agent-txn:${code}:${Date.now()}`, JSON.stringify({ amount: -amount, phone: "Correction", date: Date.now(), source: "admin-debit" }));
  return json({ ok: true, balance: agent.balance });
}

// Admin: manually credit a commission that was missed (e.g. a payment made
// before the referral code was being passed through).
async function handleAdminAgentCredit(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const code = (body.code || "").trim().toUpperCase();
  const phone = normalizePhone(body.phone || "");
  if (!code || !phone) return json({ error: "missing_code_or_phone" }, 400);
  const r = await creditAgentCommission(env, code, phone, { key: `manual:${code}:${phone}:${randomId(4)}`, source: "admin-manual" });
  return json({ ok: r.credited, ...r });
}

async function handleAdminAgentWithdrawalComplete(request, env) {
  if (!isAdmin(request, env)) return json({ error: "unauthorized" }, 401);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid_json_body" }, 400); }
  const { withdrawalId } = body;
  if (!withdrawalId) return json({ error: "missing_withdrawal_id" }, 400);

  const raw = await env.UNLOCKS.get(`agent-withdrawal:${withdrawalId}`);
  if (!raw) return json({ error: "not_found" }, 404);
  const wd = JSON.parse(raw);
  if (wd.status === "paid") return json({ ok: true, already: true });

  const agentRaw = await env.UNLOCKS.get(`agent:${wd.code}`);
  if (agentRaw) {
    const agent = JSON.parse(agentRaw);
    agent.balance = Math.max(0, (agent.balance || 0) - wd.amount);
    await env.UNLOCKS.put(`agent:${wd.code}`, JSON.stringify(agent));
  }

  wd.status = "paid";
  wd.paidAt = Date.now();
  await env.UNLOCKS.put(`agent-withdrawal:${withdrawalId}`, JSON.stringify(wd));
  await env.UNLOCKS.delete(`agent-withdrawal-pending:${wd.code}`);
  return json({ ok: true });
}

// -------------------------------------------------------------------- Misc

async function handlePricing(env) {
  return json({
    kes: KES_PRICE,
    exclusive_kes: EXCLUSIVE_PRICE,
    usd: USD_PRICE,
    days: SUBSCRIPTION_DAYS,
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }
    const url = new URL(request.url);
    try {
      if (url.pathname === "/ads-current") return await handleAdsCurrent(request, env);
      if (url.pathname === "/ad-media") return await handleAdMedia(request, env);
      if (url.pathname === "/ads-impression" && request.method === "POST") return await handleAdEvent(request, env, "impression");
      if (url.pathname === "/ads-click" && request.method === "POST") return await handleAdEvent(request, env, "click");
      if (url.pathname === "/agent-forgot" && request.method === "POST") return await handleAgentForgot(request, env);
      if (url.pathname === "/agent-reset-password" && request.method === "POST") return await handleAgentResetPassword(request, env);
      if (url.pathname === "/admin/agent-reset-password" && request.method === "POST") return await handleAdminAgentResetPassword(request, env);
      if (url.pathname === "/admin/exclusive-scheduled") return await handleAdminScheduledList(request, env);
      if (url.pathname === "/admin/exclusive-scheduled-delete" && request.method === "POST") return await handleAdminScheduledDelete(request, env);
      if (url.pathname === "/admin/exclusive-scheduled-publish" && request.method === "POST") return await handleAdminScheduledPublishNow(request, env);
      if (url.pathname === "/admin/exclusive-history-edit" && request.method === "POST") return await handleAdminExclusiveHistoryEdit(request, env);
      if (url.pathname === "/admin/special-links") return await handleAdminSpecialLinks(request, env);
      if (url.pathname === "/admin/special-links-add" && request.method === "POST") return await handleAdminSpecialLinkAdd(request, env);
      if (url.pathname === "/admin/special-links-remove" && request.method === "POST") return await handleAdminSpecialLinkRemove(request, env);
      if (url.pathname === "/admin/ads-list") return await handleAdminAdsList(request, env);
      if (url.pathname === "/admin/ads-settings") return await handleAdminAdsSettings(request, env);
      if (url.pathname === "/admin/ads-add" && request.method === "POST") return await handleAdminAdsAdd(request, env);
      if (url.pathname === "/admin/ads-update" && request.method === "POST") return await handleAdminAdsUpdate(request, env);
      if (url.pathname === "/payhero-initiate" && request.method === "POST") return await handlePayheroInitiate(request, env);
      if (url.pathname === "/payhero-webhook" && request.method === "POST") return await handlePayheroWebhook(request, env);
      if (url.pathname === "/payhero-check") return await handlePayheroCheck(request, env);
      if (url.pathname === "/restore") return await handleRestore(request, env);
      if (url.pathname === "/unlocked-picks") return await handleUnlockedPicks(request, env);
      if (url.pathname === "/pricing") return await handlePricing(env);
      if (url.pathname === "/recent-unlocks") return await handleRecentUnlocks(env);

      if (url.pathname === "/exclusive-current") return await handleExclusiveCurrent(request, env);
      if (url.pathname === "/exclusive-history") return await handleExclusiveHistory(request, env);
      if (url.pathname === "/exclusive-unlocked") return await handleExclusiveUnlocked(request, env);
      if (url.pathname === "/exclusive-restore") return await handleExclusiveRestore(request, env);
      if (url.pathname === "/bookmakers-current") return await handleBookmakersCurrent(request, env);

      if (url.pathname === "/admin/extract-slip" && request.method === "POST") return await handleAdminExtractSlip(request, env);
      if (url.pathname === "/admin/exclusive-slip" && request.method === "POST") return await handleAdminExclusiveSlip(request, env);
      if (url.pathname === "/admin/exclusive-current-full") return await handleAdminExclusiveCurrentFull(request, env);
      if (url.pathname === "/admin/exclusive-archive-current" && request.method === "POST") return await handleAdminExclusiveArchiveCurrent(request, env);
      if (url.pathname === "/admin/exclusive-grade" && request.method === "POST") return await handleAdminExclusiveGrade(request, env);
      if (url.pathname === "/admin/exclusive-history-delete" && request.method === "POST") return await handleAdminExclusiveHistoryDelete(request, env);
      if (url.pathname === "/admin/exclusive-history-remove-leg" && request.method === "POST") return await handleAdminExclusiveHistoryRemoveLeg(request, env);
      if (url.pathname === "/admin/bookmakers-list") return await handleAdminBookmakersList(request, env);
      if (url.pathname === "/admin/bookmakers-add" && request.method === "POST") return await handleAdminBookmakersAdd(request, env);
      if (url.pathname === "/admin/bookmakers-remove" && request.method === "POST") return await handleAdminBookmakersRemove(request, env);
      if (url.pathname === "/admin/sms-paste" && request.method === "POST") return await handleAdminSmsPaste(request, env);

      if (url.pathname === "/agent-apply" && request.method === "POST") return await handleAgentApply(request, env);
      if (url.pathname === "/agent-status") return await handleAgentStatus(request, env);
      if (url.pathname === "/agent-set-password" && request.method === "POST") return await handleAgentSetPassword(request, env);
      if (url.pathname === "/agent-login" && request.method === "POST") return await handleAgentLogin(request, env);
      if (url.pathname === "/agent-dashboard") return await handleAgentDashboard(request, env);
      if (url.pathname === "/agent-withdraw-request" && request.method === "POST") return await handleAgentWithdrawRequest(request, env);
      if (url.pathname === "/admin/agent-invite-generate" && request.method === "POST") return await handleAdminAgentInviteGenerate(request, env);
      if (url.pathname === "/admin/agent-invite-list") return await handleAdminAgentInviteList(request, env);
      if (url.pathname === "/admin/agent-invite-delete" && request.method === "POST") return await handleAdminAgentInviteDelete(request, env);
      if (url.pathname === "/admin/agent-credit" && request.method === "POST") return await handleAdminAgentCredit(request, env);
      if (url.pathname === "/admin/agent-debit" && request.method === "POST") return await handleAdminAgentDebit(request, env);
      if (url.pathname === "/admin/agent-terminate" && request.method === "POST") return await handleAdminAgentTerminate(request, env);
      if (url.pathname === "/jackpots") return await handleJackpots(request, env);
      if (url.pathname === "/jackpot-picks") return await handleJackpotPicks(url, env);
      if (url.pathname === "/admin/jackpot-unlock" && request.method === "POST") return await handleAdminJackpotUnlock(request, env);
      if (url.pathname === "/jackpot-restore" && request.method === "POST") return await handleJackpotRestore(request, env);
      if (url.pathname === "/admin/jackpot" && request.method === "POST") return await handleAdminJackpot(request, env);
      if (url.pathname === "/admin/jackpot-read" && request.method === "POST") return await handleAdminJackpotRead(request, env);
      if (url.pathname === "/admin/sales") return await handleAdminSales(request, env);
      if (url.pathname === "/admin/agent-list") return await handleAdminAgentList(request, env);
      if (url.pathname === "/admin/agent-approve" && request.method === "POST") return await handleAdminAgentApprove(request, env);
      if (url.pathname === "/admin/agent-reject" && request.method === "POST") return await handleAdminAgentReject(request, env);
      if (url.pathname === "/admin/agent-withdrawals") return await handleAdminAgentWithdrawals(request, env);
      if (url.pathname === "/admin/agent-withdrawal-complete" && request.method === "POST") return await handleAdminAgentWithdrawalComplete(request, env);

      return json({ error: "not_found" }, 404);
    } catch (e) {
      console.log("error", String(e));
      return json({ error: "internal_error" }, 500);
    }
  },

  // Daily cron (see wrangler.toml): enforce the 21-day agent inactivity rule.
  async scheduled(event, env, ctx) {
    if (event.cron === "0 1 * * *") ctx.waitUntil(expireInactiveAgents(env));
    ctx.waitUntil(maybePublishScheduled(env));
    ctx.waitUntil(expireAds(env));
  },
};
