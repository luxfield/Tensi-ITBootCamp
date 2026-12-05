<template>
  <main v-if="a" class="page">
    <!-- Ringkasan: cincin deteksi, banner, identitas, tag, properti -->
    <section class="card report-head">
      <Gauge :value="r.flagged" :total="r.total" :tone="tone" />
      <div class="rh-main">
        <div class="banner" :class="tone">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path v-if="r.flagged" d="M12 3l10 18H2zM12 10v5M12 18v.5" /><path v-else d="M5 12l5 5 9-10" /></svg>
          <span v-if="r.flagged"><b>{{ r.flagged }}/{{ r.total }}</b> pemeriksaan menandai {{ a.kind.endsWith("-list") ? "daftar" : "berkas" }} ini <b>{{ LABEL[a.verdict].toLowerCase() }}</b></span>
          <span v-else>Tidak ada pemeriksaan yang menandai bukti ini berbahaya{{ a.verdict === "unknown" ? ". Tapi belum dikenali sistem bukan berarti pasti aman." : "." }}</span>
        </div>
        <code v-if="!isList" class="hash big">{{ a.sha256 }}</code>
        <h2 class="rh-name">{{ a.parentId ? "↳ " : "" }}{{ a.name }}</h2>
        <div class="tagrow"><span v-for="t in tagList" :key="t" class="tag">{{ t }}</span></div>
      </div>
      <dl class="rh-meta">
        <div v-if="!isList"><dt>Ukuran</dt><dd>{{ fmtSize(a.size) }}</dd></div>
        <div><dt>Dianalisis</dt><dd>{{ a.createdAt }}</dd></div>
        <div><dt>Jenis</dt><dd>{{ a.kindLabel }}</dd></div>
        <div><dt>Hasil</dt><dd><span class="vpill" :class="a.verdict">{{ LABEL[a.verdict] }}</span></dd></div>
      </dl>
    </section>

    <div class="nextbar">
      <span><b>Langkah berikutnya:</b> gabungkan bukti ini dengan bukti lain, hitung skor risiko kasus, lalu putuskan tindakan.</span>
      <RouterLink class="nx-btn sm ghost" to="/threatlens?tambah=1">+ Tambah bukti lain</RouterLink>
      <RouterLink class="nx-btn sm" to="/threatlens/kasus?run=1">Lanjut ke Analisis &amp; keputusan &rarr;</RouterLink>
    </div>

    <nav class="tabs">
      <button v-for="t in tabs" :key="t.key" :class="{ on: tab === t.key }" @click="tab = t.key">{{ t.label }}<i v-if="t.n">{{ t.n }}</i></button>
      <span class="sp"></span>
      <button class="tabact" title="Hapus bukti ini dari kasus" @click="remove">Hapus</button>
    </nav>

    <!-- DETEKSI -->
    <section v-if="tab === 'deteksi'" class="card flush">
      <div class="card-h"><b>Hasil pemeriksaan</b><small class="muted">{{ r.total }} pemeriksaan dari aturan deteksi dan daftar ancaman yang dikenal</small></div>
      <table class="list det">
        <thead><tr><th>Pemeriksa</th><th>Indikator</th><th>Hasil</th></tr></thead>
        <tbody>
          <tr v-for="f in sorted" :key="f.id">
            <td class="eng">{{ f.reference }}</td>
            <td><div class="ind">{{ f.indicator }}</div><small class="muted">{{ f.detail }}</small></td>
            <td class="res" :class="f.result"><span class="ri"></span>{{ LABEL[f.result] }}<small v-if="f.result !== 'benign' && f.result !== 'unknown'"> · {{ f.severity }}</small></td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- DETAIL -->
    <template v-if="tab === 'detail'">
      <section class="card">
        <h3>Identitas berkas</h3>
        <table class="kv">
          <tbody>
            <tr v-if="!isList"><th>MD5</th><td><code>{{ a.md5 }}</code></td></tr>
            <tr v-if="!isList"><th>SHA-1</th><td><code>{{ a.sha1 }}</code></td></tr>
            <tr v-if="!isList"><th>SHA-256</th><td><code>{{ a.sha256 }}</code></td></tr>
            <tr><th>Nama</th><td>{{ a.name }}</td></tr>
            <tr><th>Jenis</th><td>{{ a.kindLabel }} <span class="tag">{{ a.kind }}</span></td></tr>
            <tr v-if="!isList"><th>Ukuran</th><td>{{ fmtSize(a.size) }} ({{ a.size }} byte)</td></tr>
            <tr><th>Sumber bukti</th><td>{{ store.sourceTitle(a.source) }}</td></tr>
            <tr><th>Dianalisis</th><td>{{ a.createdAt }} · kasus {{ store.st.case.code }}</td></tr>
          </tbody>
        </table>
      </section>
      <section class="card">
        <h3>Hasil pemeriksaan rinci</h3>
        <KvTable :data="a.details" />
      </section>
    </template>

    <!-- RELASI -->
    <template v-if="tab === 'relasi'">
      <section class="card flush">
        <div class="card-h"><b>Alamat dan jejak yang ditemukan</b><small class="muted">dicocokkan dengan daftar ancaman saat analisis AI</small></div>
        <table v-if="iocs.length" class="list">
          <thead><tr><th>Indikator</th><th>Jenis</th><th>Di bukti ini</th><th>Daftar ancaman</th><th>Muncul juga di</th></tr></thead>
          <tbody>
            <tr v-for="x in iocs" :key="x.e.id">
              <td class="ind">{{ x.e.indicator }}</td>
              <td>{{ x.e.type }}</td>
              <td><span class="vpill" :class="x.e.result">{{ LABEL[x.e.result] }}</span></td>
              <td>
                <span v-if="x.rep" class="vpill" :class="x.rep.result" :title="x.rep.detail">{{ LABEL[x.rep.result] }}</span>
                <small v-else class="muted">belum dicek, jalankan analisis AI</small>
              </td>
              <td><RouterLink v-for="o in x.others" :key="o.id" :to="`/threatlens/analisis/${o.id}`" class="rel">{{ o.name }}</RouterLink><small v-if="!x.others.length" class="muted">—</small></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty">Tidak ditemukan alamat situs, IP, nomor HP, atau sidik jari berkas di bukti ini.</p>
      </section>
      <section class="card flush">
        <div class="card-h"><b>Berkas terkait</b></div>
        <table v-if="related.length" class="list">
          <tbody>
            <tr v-for="x in related" :key="x.a.id" @click="$router.push(`/threatlens/analisis/${x.a.id}`)">
              <td style="width:110px"><span class="tag">{{ x.rel }}</span></td>
              <td><div class="nm">{{ x.a.name }}</div><code class="hash">{{ x.a.sha256 }}</code></td>
              <td>{{ x.a.kindLabel }}</td>
              <td><span class="vpill" :class="x.a.verdict">{{ LABEL[x.a.verdict] }}</span></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty">Tidak ada berkas lain yang terkait (lampiran atau isi arsip).</p>
      </section>
    </template>

    <!-- CDR -->
    <section v-if="tab === 'cdr'" class="card"><CdrBox :artifact="a" /></section>
  </main>
  <main v-else class="page"><p class="empty">Bukti ini tidak ada di kasus yang sedang dibuka. <RouterLink to="/threatlens">Kembali ke beranda</RouterLink></p></main>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCaseStore } from "@/stores/caseStore.js";
import { norm } from "@shared/scoring.js";
import { LABEL, RANK, ratio, fmtSize, tags } from "@/lib/verdict.js";
import Gauge from "@/components/threatlens/Gauge.vue";
import KvTable from "@/components/threatlens/KvTable.vue";
import CdrBox from "@/components/threatlens/CdrBox.vue";

const store = useCaseStore(), route = useRoute(), router = useRouter();
const a = computed(() => store.st.artifacts.find(x => x.id === Number(route.params.id)));
const tab = ref("deteksi");
watch(() => route.params.id, () => { tab.value = "deteksi"; });

const isList = computed(() => a.value.kind.endsWith("-list"));
const findings = computed(() => store.st.evidence.filter(e => e.artifact === a.value.id));
const r = computed(() => ratio(findings.value));
const tone = computed(() => r.value.flagged ? (a.value.verdict === "malicious" ? "malicious" : "suspicious") : a.value.verdict === "benign" ? "clean" : "unknown");
const sorted = computed(() => findings.value.slice().sort((x, y) => RANK[y.result] - RANK[x.result] || y.severity - x.severity));
const tagList = computed(() => tags(a.value));

const IOC_TYPES = ["domain", "ip", "phone", "hash", "usb-hid"];
const iocs = computed(() => findings.value.filter(e => IOC_TYPES.includes(e.type)).map(e => {
  const k = norm(e.indicator);
  const same = store.st.evidence.filter(x => x.id !== e.id && norm(x.indicator) === k);
  const rep = same.filter(x => x.source === "osint" || x.source === "phone").sort((p, q) => RANK[q.result] - RANK[p.result])[0];
  const ids = [...new Set(same.map(x => x.artifact).filter(id => id && id !== a.value.id))];
  return { e, rep: e.source === "osint" || e.source === "phone" ? null : rep, others: ids.map(id => store.st.artifacts.find(x => x.id === id)).filter(Boolean) };
}));
const related = computed(() => [
  ...store.st.artifacts.filter(x => x.id === a.value.parentId).map(x => ({ a: x, rel: "induk" })),
  ...store.st.artifacts.filter(x => x.parentId === a.value.id).map(x => ({ a: x, rel: "turunan" }))
]);

const tabs = computed(() => [
  { key: "deteksi", label: "Hasil deteksi", n: r.value.flagged || null },
  { key: "detail", label: "Detail" },
  { key: "relasi", label: "Keterkaitan", n: iocs.value.length + related.value.length || null },
  ...(a.value.cdr ? [{ key: "cdr", label: "Bersihkan dokumen" }] : [])
]);

async function remove() {
  if (!confirm(`Hapus ${a.value.name} beserta temuannya dari kasus?`)) return;
  if (await store.deleteArtifact(a.value.id)) router.push("/threatlens");
}
</script>
