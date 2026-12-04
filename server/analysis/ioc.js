// Ekstraksi IOC (URL, domain, IP, nomor HP) dari teks + utilitas defang.

const TLDS = [
  "go\\.id", "co\\.id", "ac\\.id", "or\\.id", "web\\.id", "my\\.id", "sch\\.id", "id",
  "example", "com", "net", "org", "info", "biz", "xyz", "top", "online", "site", "club", "io", "co", "me",
  "ru", "cn", "tk", "ml", "ga", "cf", "gq", "ly", "cc", "ws", "link", "click", "live", "app", "dev", "shop", "store", "icu", "buzz"
].join("|");

const URL_RE = /\b(?:https?|hxxps?):\/\/[^\s"'<>()[\]{}\\^`]+/gi;
const DOMAIN_RE = new RegExp(`(?<![\\w@.-])((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLDS}))(?![\\w-]|\\.[a-z])`, "gi");
const IP_RE = /(?<![\d.])((?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})(?![\d.]*\d)/g;
const PHONE_RE = /(?<!\d)(?:\+62|62|0)[\s.-]?8\d{1,2}(?:[\s.-]?\d){6,10}(?!\d)/g;

// Domain infrastruktur dokumen (namespace XML, dsb.) yang bukan IOC.
const IGNORE = /(^|\.)(schemas\.openxmlformats\.org|schemas\.microsoft\.com|w3\.org|purl\.org|ns\.adobe\.com|openxmlformats\.org|microsoft\.com\/office)$/i;

export const BRANDS = /(kejaksaan|kejari|kejati|kejagung|adhyaksa|polri|kepolisian|pengadilan|mahkamah|kpk|pajak|bpjs|klikbca|bca|bri|bni|mandiri|dukcapil)/i;
const OFFICIAL = /\.(go|co|ac|or|mil|sch)\.id$/i;
const SHORTENERS = /^(bit\.ly|s\.id|tinyurl\.com|t\.co|cutt\.ly|shorturl\.at|rebrand\.ly|ow\.ly|is\.gd)$/i;

export const isLookalike = d => BRANDS.test(d) && !OFFICIAL.test(d);
export const isShortener = d => SHORTENERS.test(d);
export const isPrivateIp = ip => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|255\.)/.test(ip);

/** "08xx" / "628xx" / "+62 8xx-..." -> "+628xx..." (null bila bukan nomor seluler Indonesia yang wajar). */
export function normPhone(s) {
  let d = String(s).replace(/[^\d+]/g, "");
  if (d.startsWith("+62")) d = d.slice(3); else if (d.startsWith("62")) d = d.slice(2); else if (d.startsWith("0")) d = d.slice(1); else return null;
  if (!/^8\d{8,11}$/.test(d)) return null;
  return "+62" + d;
}

/** Refang teks yang sudah di-defang (hxxp, [.]) agar IOC tetap terbaca. */
const refang = t => String(t).replace(/\[\.\]|\(\.\)|\{\.\}/g, ".").replace(/\bhxxp/gi, "http");

/**
 * @returns {{urls:string[], domains:string[], ips:string[], phones:string[]}}
 */
export function extractIocs(text) {
  const t = refang(text || "");
  const urls = new Set(), domains = new Set(), ips = new Set(), phones = new Set();
  for (const m of t.matchAll(URL_RE)) {
    const u = m[0].replace(/[.,;:!?'"]+$/, "");
    urls.add(u);
    const host = /^\w+:\/\/([^/:?#]+)/.exec(u)?.[1]?.toLowerCase();
    if (!host) continue;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) { if (!isPrivateIp(host)) ips.add(host); }
    else if (!IGNORE.test(host)) domains.add(host);
  }
  for (const m of t.matchAll(DOMAIN_RE)) { const d = m[1].toLowerCase(); if (!IGNORE.test(d)) domains.add(d); }
  for (const m of t.matchAll(IP_RE)) if (!isPrivateIp(m[1])) ips.add(m[1]);
  for (const m of t.matchAll(PHONE_RE)) { const p = normPhone(m[0]); if (p) phones.add(p); }
  // URL ke host internal OOXML tidak dihitung.
  return { urls: [...urls].filter(u => !IGNORE.test(/^\w+:\/\/([^/:?#]+)/.exec(u)?.[1] || "")), domains: [...domains], ips: [...ips], phones: [...phones] };
}

/** Netralkan tautan agar tidak bisa diklik: http -> hxxp, titik di host -> [.] */
export function defang(text) {
  return String(text)
    .replace(/\bhttp(s?):\/\/([^\s/"'<>]+)/gi, (m, s, host) => `hxxp${s}://${host.replace(/\./g, "[.]")}`)
    .replace(DOMAIN_RE, d => d.replace(/\./g, "[.]"));
}
