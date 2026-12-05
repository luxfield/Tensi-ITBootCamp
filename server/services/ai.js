// Klien AI netral-penyedia untuk analisis ThreatLens, dijalankan di SERVER (API key tidak pernah sampai ke browser).
// Konfigurasi: tabel settings (diatur dari tombol "AI" di aplikasi) atau variabel lingkungan AI_*.
import { get, run } from "../db/index.js";

export const AI_PRESETS = {
  openai:     { label: "OpenAI",                        type: "openai",    baseUrl: "https://api.openai.com/v1",                 model: "gpt-4o-mini" },
  openrouter: { label: "OpenRouter",                    type: "openai",    baseUrl: "https://openrouter.ai/api/v1",              model: "openai/gpt-4o-mini" },
  groq:       { label: "Groq",                          type: "openai",    baseUrl: "https://api.groq.com/openai/v1",            model: "llama-3.3-70b-versatile" },
  deepseek:   { label: "DeepSeek",                      type: "openai",    baseUrl: "https://api.deepseek.com/v1",               model: "deepseek-chat" },
  anthropic:  { label: "Anthropic (Claude)",            type: "anthropic", baseUrl: "https://api.anthropic.com",                 model: "claude-haiku-5-5" },
  gemini:     { label: "Google Gemini",                 type: "gemini",    baseUrl: "https://generativelanguage.googleapis.com", model: "gemini-2.0-flash" },
  ollama:     { label: "Ollama (lokal, tanpa key)",     type: "openai",    baseUrl: "http://localhost:11434/v1",                 model: "llama3.1", noKey: true },
  lmstudio:   { label: "LM Studio (lokal)",             type: "openai",    baseUrl: "http://localhost:1234/v1",                  model: "local-model", noKey: true },
  custom:     { label: "Custom (OpenAI-compatible)",    type: "openai",    baseUrl: "",                                          model: "" }
};

function envConfig() {
  const p = process.env.AI_PROVIDER;
  if (!p || !AI_PRESETS[p]) return null;
  return { provider: p, baseUrl: process.env.AI_BASE_URL || AI_PRESETS[p].baseUrl, model: process.env.AI_MODEL || AI_PRESETS[p].model, apiKey: process.env.AI_API_KEY || "", enabled: true };
}

export function getConfig() {
  const row = get("SELECT value FROM settings WHERE key = 'ai'");
  if (row) return JSON.parse(row.value);
  return envConfig() || { provider: "none", baseUrl: "", model: "", apiKey: "", enabled: false };
}

/** Konfigurasi untuk browser: tanpa API key. */
export function publicConfig() {
  const { apiKey, ...c } = getConfig();
  return { ...c, hasKey: !!apiKey, enabledNow: enabled(), presets: AI_PRESETS };
}

/** Simpan konfigurasi. apiKey kosong = pertahankan key lama (browser tidak pernah melihatnya). */
export function saveConfig(c) {
  const old = getConfig();
  const next = {
    provider: String(c.provider || "none"), baseUrl: String(c.baseUrl || "").trim(), model: String(c.model || "").trim(),
    apiKey: c.apiKey ? String(c.apiKey).trim() : (c.provider === old.provider ? old.apiKey : ""),
    enabled: !!c.enabled
  };
  run("INSERT INTO settings (key, value) VALUES ('ai', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(next));
  return next;
}

export function enabled(cfg = getConfig()) {
  const p = AI_PRESETS[cfg.provider];
  return !!(cfg.enabled && p && cfg.baseUrl && cfg.model && (p.noKey || cfg.apiKey));
}

export const aiLabel = () => { const c = getConfig(); return enabled(c) ? `${c.provider}/${c.model}` : "mesin aturan lokal"; };

async function post(url, headers, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const txt = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${txt.slice(0, 300)}`);
  return JSON.parse(txt);
}

/**
 * @param {string} system
 * @param {{role:'user'|'assistant', content:string}[]} messages
 * @param {object} [cfg] konfigurasi (default: yang tersimpan)
 */
export async function chat(system, messages, cfg = getConfig()) {
  const base = cfg.baseUrl.replace(/\/+$/, ""), type = AI_PRESETS[cfg.provider].type;
  if (type === "anthropic") {
    const j = await post(base + "/v1/messages", { "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" },
      { model: cfg.model, max_tokens: 800, system, messages });
    return j.content.map(c => c.text || "").join("");
  }
  if (type === "gemini") {
    const j = await post(`${base}/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, { "x-goog-api-key": cfg.apiKey },
      { systemInstruction: { parts: [{ text: system }] }, contents: messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })) });
    return j.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
  }
  const h = cfg.apiKey ? { Authorization: "Bearer " + cfg.apiKey } : {};
  const j = await post(base + "/chat/completions", h, { model: cfg.model, messages: [{ role: "system", content: system }, ...messages] });
  return j.choices?.[0]?.message?.content || "";
}
