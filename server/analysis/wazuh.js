// Impor alert Wazuh (alerts.json: satu objek JSON per baris, atau array JSON) menjadi bukti endpoint.
// Mengenali event Sysmon (EID 1 proses, 3 koneksi, 22 DNS) dan event Hardware-Guard (data.hwguard.*).

const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);

function parseAlerts(text) {
  const t = text.trim();
  if (t.startsWith("[")) return JSON.parse(t);
  if (t.startsWith("{") && !/}\s*\n\s*{/.test(t)) {
    const one = JSON.parse(t);
    return Array.isArray(one.data?.affected_items) ? one.data.affected_items : Array.isArray(one.hits?.hits) ? one.hits.hits.map(h => h._source) : [one];
  }
  return t.split(/\r?\n/).filter(l => l.trim()).map((l, i) => { try { return JSON.parse(l); } catch { throw new Error(`Baris ${i + 1} bukan JSON yang valid`); } });
}

export const looksLikeWazuh = buf => {
  const head = buf.subarray(0, 2000).toString("utf8").trimStart();
  return (head.startsWith("{") || head.startsWith("[")) && /"rule"\s*:/.test(head) && /"agent"\s*:/.test(head);
};

/** @param {Buffer} buf */
export function analyzeWazuh(buf) {
  const alerts = parseAlerts(buf.toString("utf8"));
  const byKey = new Map();
  const add = (indicator, type, a, detail) => {
    const level = +get(a, "rule.level") || 0;
    const wl = get(a, "data.hwguard.whitelisted") === true || get(a, "data.hwguard.whitelisted") === "true" || /whitelist/i.test((get(a, "rule.groups") || []).join(","));
    const result = wl ? "benign" : level >= 12 ? "malicious" : level >= 7 ? "suspicious" : "benign";
    const f = {
      indicator, type, result, severity: wl ? 5 : Math.min(100, level * 7), confidence: Math.min(0.95, 0.55 + level / 40),
      detail: `${get(a, "rule.description") || "Alert Wazuh"}${detail ? " — " + detail : ""}`,
      reference: `Wazuh rule ${get(a, "rule.id") || "?"} · level ${level}`,
      host: get(a, "agent.name") || "unknown-agent", timestamp: a.timestamp || ""
    };
    const k = type + "|" + indicator, old = byKey.get(k);
    if (!old || f.severity > old.severity) byKey.set(k, f);
  };
  for (const a of alerts) {
    const ev = get(a, "data.win.eventdata") || {}, hw = get(a, "data.hwguard");
    if (hw) {
      const vid = hw.vid_pid || (hw.vid && hw.pid ? `VID_${hw.vid}&PID_${hw.pid}` : null);
      if (vid) add(String(vid).toUpperCase(), "usb-hid", a, [hw.device, hw.cps ? `${hw.cps} karakter/detik` : "", hw.whitelisted ? "ada di whitelist" : "TIDAK ada di whitelist"].filter(Boolean).join(", "));
    }
    if (ev.commandLine) add(ev.commandLine.length > 120 ? ev.commandLine.slice(0, 117) + "..." : ev.commandLine, "process", a, `Sysmon EID 1, parent ${ev.parentImage?.split("\\").pop() || "?"}`);
    if (ev.destinationIp) add(ev.destinationIp + (ev.destinationPort ? ":" + ev.destinationPort : ""), "ip", a, `Sysmon EID 3 dari ${ev.image?.split("\\").pop() || "?"}`);
    if (ev.queryName) add(ev.queryName.toLowerCase(), "domain", a, `Sysmon EID 22 (DNS) dari ${ev.image?.split("\\").pop() || "?"}`);
    if (!hw && !ev.commandLine && !ev.destinationIp && !ev.queryName && (+get(a, "rule.level") || 0) >= 7) {
      add(get(a, "rule.description") || "alert", "alert", a, get(a, "full_log")?.slice(0, 160));
    }
  }
  const findings = [...byKey.values()];
  const worst = findings.reduce((x, f) => (f.severity > x.severity ? f : x), { severity: 0 });
  const agents = [...new Set(alerts.map(a => get(a, "agent.name")).filter(Boolean))];
  return {
    kind: "wazuh-alerts", kindLabel: "Alert Wazuh (alerts.json)",
    verdict: { result: worst.result || "unknown", severity: worst.severity || 0, confidence: worst.confidence || 0.3,
      detail: `${alerts.length} alert dari ${agents.length} agent (${agents.join(", ")}) → ${findings.length} indikator unik.`, reference: "Wazuh alerts" },
    hashFinding: false,
    findings, iocGroups: [],
    details: { jumlah_alert: alerts.length, agent: agents, rule: [...new Set(alerts.map(a => `${get(a, "rule.id")} (lvl ${get(a, "rule.level")}): ${get(a, "rule.description")}`))] },
    cdr: null
  };
}
