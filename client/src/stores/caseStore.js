// Store Pinia: konfigurasi aplikasi + state kasus aktif. Semua perubahan lewat API, server (SQLite) adalah sumber kebenaran.
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { api, downloadFile } from "@/lib/api.js";
import { notify, withProgress } from "@/lib/notify.js";
import { LABEL } from "@/lib/verdict.js";
import { riskVerdict } from "@shared/scoring.js";

const KEY = "tl_case_id";

export const useCaseStore = defineStore("case", () => {
  const meta = ref(null);         // { sources, org, wazuh, maxUploadMb }
  const st = ref(null);           // state kasus dari GET /api/cases/:id
  const cases = ref([]);
  const error = ref("");

  const caseId = computed(() => st.value?.case.id);
  const sourceTitle = key => meta.value?.sources.find(s => s.key === key)?.title || key;

  function setState(s) {
    st.value = s;
    try { localStorage.setItem(KEY, String(s.case.id)); } catch { /* abaikan */ }
  }

  /** Jalankan aksi; kesalahan ditampilkan sebagai pesan, bukan dilempar ke komponen. */
  async function guard(fn) {
    error.value = "";
    try { return await fn(); }
    catch (e) { error.value = e.message; notify("fail", "Gagal", e.message); return undefined; }
  }

  async function init() {
    await guard(async () => {
      meta.value = await api.get("/meta");
      const saved = Number(localStorage.getItem(KEY));
      if (saved) { try { setState(await api.get(`/cases/${saved}`)); } catch { /* kasus terhapus: buat baru */ } }
      if (!st.value) setState(await api.post("/cases"));
      await refreshList();
    });
  }

  const refreshList = () => guard(async () => { cases.value = await api.get("/cases"); });
  const refresh = () => guard(async () => setState(await api.get(`/cases/${caseId.value}`)));
  const newCase = () => guard(async () => { setState(await api.post("/cases")); await refreshList(); });
  const openCase = id => guard(async () => setState(await api.get(`/cases/${id}`)));

  /** Simpan state baru dan kembalikan id artefak induk terbaru (hasil kiriman terakhir). */
  function newId(s) {
    setState(s);
    return Math.max(...s.artifacts.filter(a => !a.parentId).map(a => a.id));
  }

  const act = (method, path, body) => guard(async () => {
    setState(await api[method](`/cases/${caseId.value}${path}`, body));
    return true;
  });

  /** Mulai kasus baru bila kasus aktif sudah berisi bukti, supaya hasil analisis hanya dari bukti yang baru dikirim. */
  async function fresh() {
    if (st.value.artifacts.length) { setState(await api.post("/cases")); await refreshList(); }
  }
  /** Beri judul otomatis dari nama bukti pertama. */
  async function autoTitle(name) {
    if (!st.value.case.title && name) setState(await api.patch(`/cases/${caseId.value}`, { title: "Analisis " + name }));
  }

  const SCAN = ["Mengunggah & menghitung hash", "Mengenali jenis berkas", "Menjalankan aturan deteksi", "Mencocokkan threat intel", "Menyusun hasil"];
  /** Kirim bukti dengan progres, lalu tampilkan modal hasilnya. */
  async function scan(fn) {
    const id = await withProgress("Memeriksa bukti", SCAN, () => guard(fn));
    if (id != null) {
      const a = st.value.artifacts.find(x => x.id === id);
      const v = a?.verdict || "unknown";
      await guard(() => autoTitle(a?.name));
      notify(v === "malicious" || v === "suspicious" ? "warn" : "ok",
        v === "malicious" ? "Berisiko: ancaman ditemukan" : v === "suspicious" ? "Perlu dipantau: bukti mencurigakan" : v === "benign" ? "Tidak berisiko" : "Belum dapat disimpulkan",
        (a ? a.name + " → " : "") + LABEL[v] + ". " + (v === "unknown" ? "Sistem tidak mengenali bukti ini. Tidak terdeteksi bukan berarti aman." : v === "benign" ? "Tidak ditemukan tanda serangan." : "Detailnya ada di halaman hasil analisis."),
        { label: "Lanjut ke analisis & keputusan", run: () => location.assign("/threatlens/kasus?run=1") });
    }
    return id;
  }

  return {
    meta, st, cases, error, caseId, sourceTitle,
    init, refresh, refreshList, newCase, openCase,
    /** Unggah file ke satu sumber bukti (dianalisis di server). @returns id artefak baru */
    fresh: () => guard(fresh),
    riskVerdict: computed(() => riskVerdict(st.value?.risk)),
    uploadFile: (source, file) => scan(async () => newId(await api.upload(`/cases/${caseId.value}/artifacts/upload?source=${source}`, file))),
    /** Kirim teks (pesan / daftar IOC / nomor HP). @returns id artefak baru */
    submitText: (source, text) => scan(async () => newId(await api.post(`/cases/${caseId.value}/artifacts`, { source, text }))),
    deleteArtifact: async aid => { const ok = await act("del", `/artifacts/${aid}`); if (ok) notify("ok", "Artefak dihapus", "Artefak dan temuannya sudah dikeluarkan dari kasus."); return ok; },
    investigate: async () => {
      const ok = await withProgress("Hermes sedang menginvestigasi", ["Mengumpulkan bukti dari 5 sumber", "Normalisasi ke format JSON", "Korelasi IOC antar sumber", "Menghitung skor risiko", "Menyusun usulan Active Response"], () => act("post", "/investigate"));
      if (ok && st.value.risk) notify(st.value.risk.score >= 60 ? "warn" : "ok", "Investigasi selesai", "Skor risiko " + st.value.risk.score + "/100 (" + st.value.risk.level + "). " + (st.value.responses.length ? st.value.responses.length + " usulan Active Response menunggu keputusan Anda." : "Tidak ada usulan tindakan."));
      return ok;
    },
    runCdr: async aid => {
      const ok = await withProgress("Menetralkan dokumen (CDR)", ["Membongkar isi dokumen", "Membuang makro & elemen aktif", "Membangun ulang PDF datar", "Memberi watermark"], () => act("post", `/cdr/${aid}`));
      if (ok) notify("ok", "Dokumen bersih siap", "Elemen aktif sudah dibuang. Dokumen hasil CDR bisa diunduh.");
      return ok;
    },
    patch: body => act("patch", "", body),
    decide: async (rid, decision) => {
      const ok = await act("post", `/responses/${encodeURIComponent(rid)}`, { decision });
      if (ok) notify("ok", decision === "approve" ? "Tindakan diotorisasi" : "Usulan ditolak", decision === "approve" ? "Active Response dicatat dan dijalankan sesuai otorisasi Anda." : "Keputusan penolakan tercatat di audit trail.");
      return ok;
    },

    chat: (question, history) => guard(() => api.post(`/cases/${caseId.value}/hermes/chat`, { question, history })),

    /** Unduh laporan (pdf|json) atau dokumen CDR, lalu muat ulang state (audit trail). */
    download: async (path, fallback) => {
      const ok = await guard(async () => { await downloadFile(`/cases/${caseId.value}${path}`, fallback); await refresh(); return true; });
      if (ok) notify("ok", "Unduhan dimulai", fallback + " sedang diunduh dan tercatat di audit trail.");
      return ok;
    },

    /** Catat tindakan respons dari workstation SOC ke audit trail kasus. */
    workstationAudit: message => guard(() => api.post(`/cases/${caseId.value}/audit`, { message }))
  };
});
