<template>
  <div class="two">
    <div>
      <h3>Kesimpulan Anda</h3>
      <label>Kesimpulan akhir
        <select :value="store.st.case.verdict" @change="store.patch({ verdict: $event.target.value })">
          <option value="auto">Ikuti hasil sistem</option>
          <option v-for="v in ['Kritis', 'Tinggi', 'Sedang', 'Rendah', 'Salah deteksi (aman)']" :key="v">{{ v }}</option>
        </select>
      </label>
      <label>Alasan Anda<textarea v-model="note" rows="3" placeholder="Tulis alasan singkat, mis. lampiran terbukti berisi makro jahat." @input="saveNote"></textarea></label>
    </div>
    <div>
      <h3>Unduh laporan</h3>
      <p class="muted">PDF berisi kop surat, ringkasan untuk pimpinan (di samping), lampiran teknis, dan kolom tanda tangan.</p>
      <p class="row"><button class="nx-btn" @click="dl('pdf')">Unduh PDF</button>
        <button class="nx-btn ghost" @click="dl('json')">Unduh JSON (data teknis)</button></p>
    </div>
  </div>

  <!-- Pratinjau halaman pertama PDF: isinya sama dengan yang diunduh -->
  <h4>Pratinjau laporan</h4>
  <article v-if="b" class="paper">
    <header class="kop">
      <img src="/brand/logo-full.png" alt="">
      <div><b class="k1">{{ b.org.toUpperCase() }}</b><b class="k2">{{ b.unit.toUpperCase() }}</b><small>{{ b.address }}</small></div>
    </header>
    <h2 class="ptitle">LAPORAN HASIL INVESTIGASI INSIDEN SIBER</h2>
    <p class="pno">Nomor: {{ b.nomor }}</p>
    <p class="pclass">RAHASIA</p>

    <div class="pverdict" :class="b.verdict?.key">
      <span class="pscore">{{ b.score }}<small>/100</small></span>
      <div><b>{{ b.verdict?.label }}</b><p>{{ b.verdict?.text }}</p></div>
    </div>

    <h3 class="psec">I. Ringkasan untuk pimpinan</h3>
    <dl class="plead">
      <dt>Apa yang terjadi?</dt><dd><p v-for="(t, i) in b.terjadi" :key="i">{{ t }}</p></dd>
      <dt>Seberapa berbahaya?</dt><dd><p>{{ b.bahaya }}</p></dd>
      <dt>Apa yang sudah dilakukan?</dt><dd><ul><li v-for="(t, i) in b.dilakukan" :key="i">{{ t }}</li></ul></dd>
      <dt>Yang perlu diputuskan</dt><dd><ul><li v-for="(t, i) in b.keputusan" :key="i">{{ t }}</li></ul></dd>
    </dl>
    <h3 class="psec">Rekomendasi</h3>
    <ol class="prec"><li v-for="(t, i) in b.rec" :key="i">{{ t }}</li></ol>
    <p class="pmore">… lampiran teknis (barang bukti, rincian temuan, catatan kegiatan) dan tanda tangan ada di PDF.</p>
  </article>
  <p v-else class="muted">Pratinjau muncul setelah analisis AI selesai (langkah 2).</p>
  <h4>Catatan kegiatan <small class="muted">(tercatat otomatis)</small></h4>
  <div class="card flush audit">
    <div v-for="(a, i) in auditDesc" :key="i"><code>{{ a.at }}</code> <b>{{ a.actor }}</b> {{ a.message }}</div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { notify } from "@/lib/notify.js";

const store = useCaseStore();
const note = ref(store.st.case.note);
watch(() => store.caseId, () => { note.value = store.st.case.note; });

let t;
function saveNote() { clearTimeout(t); t = setTimeout(() => store.patch({ note: note.value }), 500); }

const b = computed(() => store.st.brief);
const auditDesc = computed(() => store.st.audit.slice().reverse());

function dl(kind) {
  if (!store.st.risk) { notify("fail", "Laporan belum siap", "Jalankan analisis AI dulu supaya laporan terisi."); return; }
  store.download(`/report.${kind}`, `laporan.${kind}`);
}
</script>

<style>
.paper{max-width:820px;margin:8px 0 18px;background:#fff;color:#111827;border-radius:6px;padding:34px 44px;box-shadow:0 20px 50px #0007;font:14px/1.55 Arial,Helvetica,sans-serif}
.paper .kop{display:flex;align-items:center;gap:18px;padding-bottom:10px;border-bottom:3px double #111827}
.paper .kop img{width:64px}
.paper .kop div{flex:1;text-align:center;display:flex;flex-direction:column}
.paper .k1{font-size:19px}.paper .k2{font-size:15px}.paper .kop small{color:#4b5563}
.paper .ptitle{margin:20px 0 2px;text-align:center;font-size:16px;text-decoration:underline;color:#111827}
.paper .pno{margin:0;text-align:center;font-size:13px}
.paper .pclass{margin:2px 0 14px;text-align:center;color:#b91c1c;font-weight:700;font-size:12px;letter-spacing:.1em}
.pverdict{display:flex;align-items:stretch;border:1.5px solid;border-radius:6px;overflow:hidden;margin-bottom:14px}
.pverdict .pscore{display:grid;place-content:center;min-width:96px;color:#fff;font-size:30px;font-weight:700;text-align:center}
.pverdict .pscore small{font-size:11px;font-weight:400}
.pverdict div{padding:8px 14px}.pverdict b{font-size:18px}.pverdict p{margin:2px 0 0}
.pverdict.risk{border-color:#b91c1c}.pverdict.risk .pscore{background:#b91c1c}.pverdict.risk b{color:#b91c1c}
.pverdict.watch{border-color:#b45309}.pverdict.watch .pscore{background:#b45309}.pverdict.watch b{color:#b45309}
.pverdict.safe{border-color:#15803d}.pverdict.safe .pscore{background:#15803d}.pverdict.safe b{color:#15803d}
.pverdict.unknown{border-color:#475569}.pverdict.unknown .pscore{background:#475569}.pverdict.unknown b{color:#475569}
.paper .psec{margin:14px 0 8px;padding:4px 10px;background:#eef2f7;border-left:3px solid #b91c1c;font-size:14px;color:#0f172a}
.plead{display:grid;grid-template-columns:190px 1fr;margin:0;border:1px solid #cbd5e1;border-bottom:0}
.plead dt,.plead dd{margin:0;padding:8px 10px;border-bottom:1px solid #cbd5e1;background:#f8fafc}
.plead dt{font-weight:700}.plead p{margin:0 0 4px}.plead ul{margin:0;padding-left:18px}
.prec{margin:0;padding-left:22px}
.pmore{margin:14px 0 0;color:#6b7280;font-style:italic;font-size:12.5px}
@media (max-width:720px){.paper{padding:20px}.plead{grid-template-columns:1fr}}
</style>
