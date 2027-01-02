// Remote control helpers (v3.6.3): update check, in-app notices, anonymous daily check-in.
// RULE: nothing from the user's records (name, salary, OT, entries, PIN) is ever sent.
// The only values that leave the phone are: a random install id, the channel and the app version.

export const APP_VERSION = "3.6.4";
export const REMOTE_API = "https://admin.myovertimebd.com/api/public";
export const APK_DOWNLOAD_URL = "https://myovertimebd.com/downloads/myovertimebd.apk";

export const INSTALL_ID_KEY = "my_ot_install_id";
export const PING_DAY_KEY = "my_ot_ping_day";
export const STATS_OFF_KEY = "my_ot_stats_off";
export const SEEN_NOTICES_KEY = "my_ot_seen_notices";
export const UPDATE_SNOOZE_KEY = "my_ot_update_snooze";
export const TICKER_KEY = "my_ot_ticker";
export const TICKER_EVENT = "my_ot_ticker_changed";

const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)/;

// Returns 1 when a is newer than b, -1 when older, 0 when equal or not comparable.
export function compareVersions(a, b) {
  const pa = VERSION_RE.exec(String(a || ""));
  const pb = VERSION_RE.exec(String(b || ""));
  if (!pa || !pb) return 0;
  for (let i = 1; i <= 3; i++) {
    const diff = Number(pa[i]) - Number(pb[i]);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

// Picks the published release for this channel, only when it is newer than the running app.
export function pickUpdate(config, channel, currentVersion = APP_VERSION) {
  const release = config && config.releases && config.releases[channel];
  if (!release || typeof release.version !== "string") return null;
  if (compareVersions(release.version, currentVersion) <= 0) return null;
  return { version: release.version, notes: typeof release.notes === "string" ? release.notes.slice(0, 600) : "" };
}

// Picks the newest unseen notice, preferring the user's language.
export function pickNotice(config, lang, seenIds = []) {
  const list = Array.isArray(config && config.notices) ? config.notices : [];
  const seen = new Set((Array.isArray(seenIds) ? seenIds : []).map(String));
  const fresh = list.filter((n) => n && n.id != null && typeof n.title === "string" && typeof n.body === "string" && !seen.has(String(n.id)));
  if (!fresh.length) return null;
  const wanted = lang === "en" ? "en" : "bn";
  const notice = fresh.find((n) => n.locale === wanted) || fresh[0];
  return { id: String(notice.id), title: notice.title.slice(0, 160), body: notice.body.slice(0, 1500) };
}

// The owner's settings for the home-screen running line, or null when none is published.
// Plain text only: angle brackets are dropped and the length is capped.
export function pickTicker(config) {
  const ticker = config && config.ticker;
  if (!ticker || typeof ticker !== "object" || typeof ticker.text !== "string") return null;
  const text = ticker.text.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!text) return null;
  return { text, pay: ticker.pay !== false, holiday: ticker.holiday !== false };
}

// Local calendar day, used so the check-in is sent at most once per day.
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// A random id for this install. It is not derived from the phone, the user or any record.
export function newInstallId(cryptoImpl = globalThis.crypto) {
  const bytes = new Uint8Array(16);
  cryptoImpl.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// The exact body of the daily check-in. Keep this list closed: id, channel, version — nothing else.
export function buildPingBody(id, channel, version = APP_VERSION) {
  return JSON.stringify({ id: String(id), channel: channel === "apk" || channel === "play" ? channel : "pwa", version: String(version) });
}
