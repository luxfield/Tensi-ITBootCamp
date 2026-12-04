// Pengiriman Active Response ke Wazuh manager lewat Wazuh API (opsional).
// Aktif bila WAZUH_API_URL, WAZUH_API_USER, dan WAZUH_API_PASSWORD diisi di .env.
// Nama perintah (firewall-drop, dns-sinkhole, usb-block, quarantine-hash, isolate-host) harus didefinisikan
// sebagai <command> + <active-response> di ossec.conf manager, dan skripnya terpasang di agent.

const cfg = () => ({ url: (process.env.WAZUH_API_URL || "").replace(/\/$/, ""), user: process.env.WAZUH_API_USER, pass: process.env.WAZUH_API_PASSWORD });

export const wazuhConfigured = () => { const c = cfg(); return !!(c.url && c.user && c.pass); };

async function token(c) {
  const r = await fetch(`${c.url}/security/user/authenticate?raw=true`, {
    method: "POST", headers: { Authorization: "Basic " + Buffer.from(`${c.user}:${c.pass}`).toString("base64") }, signal: AbortSignal.timeout(10000)
  });
  if (!r.ok) throw new Error(`autentikasi Wazuh gagal (HTTP ${r.status})`);
  return (await r.text()).trim();
}

/** @returns {Promise<string>} ringkasan hasil untuk audit */
export async function sendActiveResponse(ar) {
  if (!ar) return "Tindakan lokal (tanpa Wazuh).";
  if (!wazuhConfigured()) return "Wazuh API belum dikonfigurasi (WAZUH_API_URL) — perintah dicatat, belum dikirim ke agent.";
  const c = cfg();
  try {
    const t = await token(c), auth = { Authorization: `Bearer ${t}` };
    let qs = "";
    if (ar.agentName) {
      const r = await fetch(`${c.url}/agents?name=${encodeURIComponent(ar.agentName)}&select=id`, { headers: auth, signal: AbortSignal.timeout(10000) });
      const id = (await r.json())?.data?.affected_items?.[0]?.id;
      if (!id) return `Agent ${ar.agentName} tidak ditemukan di Wazuh — perintah tidak dikirim.`;
      qs = `?agents_list=${id}`;
    }
    const r = await fetch(`${c.url}/active-response${qs}`, {
      method: "PUT", headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ command: ar.command, arguments: [], alert: ar.alert }), signal: AbortSignal.timeout(15000)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) return `Wazuh menolak perintah: ${j.detail || j.message || "HTTP " + r.status}`;
    return `Terkirim ke Wazuh: ${j.data?.total_affected_items ?? "?"} agent menerima perintah ${ar.command}.`;
  } catch (e) {
    return `Gagal menghubungi Wazuh API: ${e.message}`;
  }
}
