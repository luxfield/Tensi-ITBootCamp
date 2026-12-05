// Usulan tindakan (Active Response) dibangun dari bukti kasus (bukan daftar tetap).
// Hanya indikator malicious/suspicious yang diusulkan; "unknown" tidak pernah diblokir otomatis.
import { norm } from "../../shared/scoring.js";
import { sourceByKey } from "../../shared/sources.js";

const strength = list => {
  const srcs = new Set(list.map(e => e.source));
  const mal = list.some(e => e.result === "malicious");
  return { srcs, mal, confirmed: mal || srcs.size >= 2 };
};

function why(list, verb) {
  const { srcs, mal, confirmed } = strength(list);
  const names = [...srcs].map(s => sourceByKey[s]?.title || s).join(", ");
  return confirmed
    ? `${list.length} bukti dari ${names}${mal ? ", termasuk yang jelas berbahaya" : ""}. Cukup kuat untuk ${verb}.`
    : `Baru 1 sumber (${names}) yang menandai mencurigakan. Sebaiknya dicek lagi sebelum ${verb}.`;
}

/**
 * @param {object[]} evidence bukti kasus (bentuk getState)
 * @returns {{id, kind, action, target, cmd, ar, why, confirmed, evidence:number[]}[]}
 */
export function proposeResponses(evidence) {
  const groups = new Map();
  const put = (id, base, e) => {
    if (!groups.has(id)) groups.set(id, { id, ...base, list: [] });
    groups.get(id).list.push(e);
  };
  for (const e of evidence) {
    if (e.result !== "malicious" && e.result !== "suspicious") continue;
    const v = norm(e.indicator);
    if (e.type === "ip") put(`ip:${v}`, { kind: "ip", target: v, action: `Blokir alamat IP ${v} di semua komputer`,
      cmd: `firewall-drop -> semua agent: drop src/dst ${v}`, ar: { command: "firewall-drop", alert: { data: { srcip: v } } } }, e);
    if (e.type === "domain") put(`dns:${v}`, { kind: "domain", target: v, action: `Blokir situs ${v} supaya tidak bisa dibuka`,
      cmd: `dns-sinkhole -> resolver internal: ${v} -> 0.0.0.0`, ar: { command: "dns-sinkhole", alert: { data: { domain: v } } } }, e);
    if (e.type === "usb-hid") put(`usb:${v}`, { kind: "usb-hid", target: v, action: `Blokir perangkat USB ${v} di semua komputer`,
      cmd: `usb-block -> semua agent: ${v}`, ar: { command: "usb-block", alert: { data: { hwguard: { vid_pid: v } } } } }, e);
    if (e.type === "hash" && e.result === "malicious") put(`hash:${v}`, { kind: "hash", target: v, action: `Karantina berkas berbahaya ${v.replace(/^sha256:/, "").slice(0, 12)}… di semua komputer`,
      cmd: `quarantine-hash -> semua agent: ${v}`, ar: { command: "quarantine-hash", alert: { data: { sha256: v.replace(/^sha256:/, "") } } } }, e);
    if (e.type === "phone" && e.result === "malicious") put(`phone:${v}`, { kind: "phone", target: v, action: `Masukkan nomor ${v} ke daftar pantau dan laporkan ke operator`,
      cmd: `watchlist add phone ${v}`, ar: null }, e);
    // Host endpoint dengan proses/koneksi berbahaya -> isolasi host.
    if (e.source === "endpoint" && ["process", "ip", "domain", "usb-hid"].includes(e.type) && e.result === "malicious" && e.host && e.host !== "-") {
      put(`host:${e.host}`, { kind: "host", target: e.host, action: `Putuskan komputer ${e.host} dari jaringan`,
        cmd: `isolate-host -> agent ${e.host}: blok semua lalu lintas kecuali ke Wazuh manager`, ar: { command: "isolate-host", agentName: e.host, alert: { data: {} } } }, e);
    }
  }
  const verbs = { ip: "memblokir IP ini", domain: "memblokir situs ini", "usb-hid": "memblokir perangkat ini", hash: "mengarantina berkas ini", phone: "memasukkan nomor ini ke daftar pantau", host: "memutus komputer ini dari jaringan" };
  return [...groups.values()].map(({ list, ...g }) => ({
    ...g, why: why(list, verbs[g.kind]), confirmed: strength(list).confirmed, evidence: list.map(e => e.id)
  })).sort((a, b) => b.confirmed - a.confirmed || a.id.localeCompare(b.id));
}
