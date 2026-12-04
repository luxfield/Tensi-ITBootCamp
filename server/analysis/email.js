// Parser email .eml (RFC 5322 + MIME) dan analisis phishing: SPF/DKIM/DMARC, spoofing, isi, lampiran.
import { analyzeText } from "./text.js";
import { extractIocs, isLookalike, defang } from "./ioc.js";

function decodeWords(s) {
  return s.replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (m, cs, enc, data) => {
    try {
      const b = enc.toLowerCase() === "b" ? Buffer.from(data, "base64") : Buffer.from(data.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16))), "latin1");
      return b.toString(/utf-?8/i.test(cs) ? "utf8" : "latin1");
    } catch { return m; }
  });
}

function parseHeaders(block) {
  const out = [];
  for (const line of block.replace(/\r\n/g, "\n").replace(/\n[ \t]+/g, " ").split("\n")) {
    const i = line.indexOf(":"); if (i > 0) out.push([line.slice(0, i).trim(), decodeWords(line.slice(i + 1).trim())]);
  }
  return out;
}

const param = (v, name) => new RegExp(`${name}\\*?=\\s*"?([^";]+)"?`, "i").exec(v || "")?.[1];

function decodeBody(body, cte) {
  const e = (cte || "").toLowerCase();
  if (e === "base64") return Buffer.from(body.replace(/\s+/g, ""), "base64");
  if (e === "quoted-printable") return Buffer.from(body.replace(/=\r?\n/g, "").replace(/=([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))), "latin1");
  return Buffer.from(body, "latin1");
}

/** Pecah satu entitas MIME menjadi daftar bagian daun (teks/lampiran). */
function walk(raw, depth = 0) {
  const sep = raw.search(/\r?\n\r?\n/);
  const headers = parseHeaders(sep >= 0 ? raw.slice(0, sep) : raw);
  const body = sep >= 0 ? raw.slice(sep).replace(/^\r?\n\r?\n/, "") : "";
  const h = n => headers.find(x => x[0].toLowerCase() === n)?.[1] || "";
  const ct = h("content-type") || "text/plain";
  if (/^multipart\//i.test(ct) && depth < 8) {
    const b = param(ct, "boundary");
    if (b) {
      const pieces = body.split(new RegExp(`\\r?\\n?--${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:--)?[ \\t]*\\r?\\n?`));
      return { headers, parts: pieces.slice(1).filter(p => p.trim() && !p.startsWith("--")).flatMap(p => walk(p, depth + 1).parts) };
    }
  }
  const disp = h("content-disposition");
  const filename = param(disp, "filename") || param(ct, "name");
  const data = decodeBody(body, h("content-transfer-encoding"));
  return { headers, parts: [{ type: ct.split(";")[0].trim().toLowerCase(), filename: filename ? decodeWords(filename) : null, attachment: /attachment/i.test(disp) || !!filename, data }] };
}

export const looksLikeEmail = buf => {
  const head = buf.subarray(0, 4096).toString("latin1");
  return /^(Return-Path|Received|From|Delivered-To|MIME-Version|Message-ID|Subject|X-[\w-]+):/im.test(head) && /^From:/im.test(head) && /\r?\n\r?\n/.test(head + "\n\n");
};

const domainOf = addr => /@([\w.-]+)/.exec(addr || "")?.[1]?.toLowerCase() || "";
const stripHtml = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<a\b[^>]*href="([^"]+)"[^>]*>/gi, " $1 ").replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

/** @param {Buffer} buf */
export function analyzeEmail(buf) {
  const root = walk(buf.toString("latin1"));
  const H = n => root.headers.filter(x => x[0].toLowerCase() === n.toLowerCase()).map(x => x[1]);
  const from = H("From")[0] || "", returnPath = H("Return-Path")[0] || "", replyTo = H("Reply-To")[0] || "";
  const auth = [...H("Authentication-Results"), ...H("ARC-Authentication-Results")].join("; ") + "; " + H("Received-SPF").map(x => "spf=" + x.split(/\s/)[0]).join("; ");
  const res = k => (new RegExp(`\\b${k}=(\\w+)`, "i").exec(auth)?.[1] || "none").toLowerCase();
  const spf = res("spf"), dkim = res("dkim"), dmarc = res("dmarc");
  const received = H("Received");
  const relayIps = [...new Set(received.flatMap(r => [...r.matchAll(/\[(\d+\.\d+\.\d+\.\d+)\]/g)].map(m => m[1])))];

  const texts = root.parts.filter(p => !p.attachment && /^text\/(plain|html)/.test(p.type)).map(p => {
    const t = p.data.toString("utf8"); return p.type === "text/html" ? stripHtml(t) : t;
  });
  const bodyText = [H("Subject")[0] || "", ...texts].join("\n").trim();
  const attachments = root.parts.filter(p => p.attachment && p.filename);

  const findings = [];
  const authBad = [spf, dmarc].some(v => /fail|softfail/.test(v));
  if (authBad || dkim === "fail") {
    findings.push({ indicator: `spf=${spf}; dkim=${dkim}; dmarc=${dmarc}`, type: "email-auth", result: "suspicious", severity: dmarc === "fail" ? 75 : 65, confidence: 0.85,
      detail: "Autentikasi pengirim gagal: server pengirim tidak berwenang mengirim atas nama domain From.", reference: "Header Authentication-Results" });
  }
  const fd = domainOf(from), rd = domainOf(returnPath), td = domainOf(replyTo);
  const mism = [rd, td].filter(d => d && d !== fd && !d.endsWith("." + fd));
  if (fd && mism.length) {
    findings.push({ indicator: `From ${fd} ≠ ${[...new Set(mism)].join(", ")}`, type: "email-spoof", result: "suspicious", severity: 60, confidence: 0.7,
      detail: "Domain From berbeda dengan Return-Path/Reply-To — balasan dan bounce diarahkan ke pihak lain.", reference: "Header From/Return-Path/Reply-To" });
  }
  if (fd && isLookalike(fd)) {
    findings.push({ indicator: fd, type: "domain", result: "suspicious", severity: 70, confidence: 0.75,
      detail: `Domain pengirim meniru instansi/merek tetapi bukan domain resmi (${from}).`, reference: "TL lookalike-domain" });
  }
  const content = analyzeText(bodyText, "isi email");
  findings.push(...content.findings);

  const worst = findings.reduce((a, f) => (f.severity > a.severity ? f : a), { severity: 0 });
  const verdict = findings.length
    ? { result: worst.result, severity: worst.severity, confidence: worst.confidence, detail: `${findings.length} indikator phishing di header/isi${attachments.length ? `, ${attachments.length} lampiran dianalisis terpisah` : ""}.`, reference: "TL email-analyzer" }
    : { result: "unknown", severity: 0, confidence: 0.4, detail: "Header dan isi tidak menunjukkan pola phishing yang dikenal.", reference: "TL email-analyzer" };

  const removed = [
    ...attachments.map(a => [`Lampiran ${a.filename} (${a.type}, ${a.data.length} byte)`, "dihapus"]),
    ...extractIocs(bodyText).urls.map(u => [`Tautan ${defang(u)}`, "di-defang"]),
    ["Konten HTML, gambar jarak jauh & pelacak", "dihapus"],
    ["Teks isi email", "dipertahankan"]
  ];
  return {
    kind: "email", kindLabel: "Email (.eml)",
    verdict, findings,
    iocGroups: [
      { context: "isi email", active: false, text: bodyText },
      { context: "relay pengirim (Received)", active: false, text: relayIps.join("\n") }
    ],
    children: attachments.map(a => ({ name: a.filename, buf: a.data })),
    details: {
      from, to: H("To")[0] || "", subject: H("Subject")[0] || "", date: H("Date")[0] || "", return_path: returnPath, reply_to: replyTo,
      spf, dkim, dmarc, x_mailer: H("X-Mailer")[0] || "", received, lampiran: attachments.map(a => ({ nama: a.filename, tipe: a.type, ukuran: a.data.length }))
    },
    cdr: {
      kind: "Email → PDF datar (tanpa lampiran)", removed,
      text: [`Dari    : ${from}`, `Kepada  : ${H("To")[0] || "-"}`, `Tanggal : ${H("Date")[0] || "-"}`, `Subjek  : ${H("Subject")[0] || "-"}`,
        `Autentikasi: spf=${spf} dkim=${dkim} dmarc=${dmarc}`, "", defang(texts.join("\n\n").trim()), "",
        attachments.length ? `[CDR: ${attachments.length} lampiran dihapus — ${attachments.map(a => a.filename).join(", ")}]` : "[CDR: tidak ada lampiran]"].join("\n")
    }
  };
}
