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

  const SCAN = ["Tensi sedang mengunggah bukti…", "Tensi sedang mengenali jenis berkas…", "Tensi sedang memeriksa tanda bahaya…", "Tensi sedang mencocokkan dengan daftar ancaman…", "Tensi sedang menyiapkan hasil…"];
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
    deleteArtifact: async aid => { const ok = await act("del", `/artifacts/${aid}`); if (ok) notify("ok", "Bukti dihapus", "Bukti dan temuannya sudah dikeluarkan dari kasus."); return ok; },
    investigate: async () => {
      const ok = await withProgress("Menganalisis bukti dengan AI", ["Tensi sedang membaca semua bukti…", "Tensi sedang merapikan data…", "Tensi sedang mencari kesamaan antar bukti…", "Tensi sedang menghitung skor risiko…", "Tensi sedang menyiapkan usulan tindakan…"], () => act("post", "/investigate"));
      if (ok && st.value.risk) notify(st.value.risk.score >= 60 ? "warn" : "ok", "Analisis selesai", "Skor risiko " + st.value.risk.score + "/100 (" + st.value.risk.level + "). " + (st.value.responses.length ? st.value.responses.length + " usulan tindakan menunggu keputusan Anda." : "Tidak ada usulan tindakan."));
      return ok;
    },
    runCdr: async aid => {
      const ok = await withProgress("Membersihkan dokumen", ["Tensi sedang membuka isi dokumen…", "Tensi sedang membuang makro dan bagian berbahaya…", "Tensi sedang menyusun ulang jadi PDF…", "Tensi sedang memberi watermark…"], () => act("post", `/cdr/${aid}`));
      if (ok) notify("ok", "Dokumen bersih siap", "Bagian berbahaya sudah dibuang. Dokumen bersihnya bisa diunduh.");
      return ok;
    },
    patch: body => act("patch", "", body),
    decide: async (rid, decision) => {
      const ok = await act("post", `/responses/${encodeURIComponent(rid)}`, { decision });
      if (ok) notify("ok", decision === "approve" ? "Tindakan disetujui" : "Usulan ditolak", decision === "approve" ? "Tindakan dicatat dan dijalankan sesuai persetujuan Anda." : "Penolakan Anda sudah dicatat.");
      return ok;
    },

    chat: (question, history) => guard(() => api.post(`/cases/${caseId.value}/hermes/chat`, { question, history })),

    /** Unduh laporan (pdf|json) atau dokumen CDR, lalu muat ulang state (audit trail). */
    download: async (path, fallback) => {
      const ok = await guard(async () => { await downloadFile(`/cases/${caseId.value}${path}`, fallback); await refresh(); return true; });
      if (ok) notify("ok", "Unduhan dimulai", fallback + " sedang diunduh.");
      return ok;
    },

    /** Catat tindakan respons dari workstation SOC ke audit trail kasus. */
    workstationAudit: message => guard(() => api.post(`/cases/${caseId.value}/audit`, { message }))
  };
});
