// Status koneksi AI kecil yang dibagi header dan dialog pengaturan.
import { api } from "@/lib/api.js";

const listeners = new Set();
const labelOf = c => (c.enabledNow ? c.provider : "lokal");

export const aiState = {
  async label() { try { return labelOf(await api.get("/ai/config")); } catch { return "lokal"; } },
  onChange(fn) { listeners.add(fn); },
  changed(cfg) { listeners.forEach(fn => fn(labelOf(cfg))); }
};
