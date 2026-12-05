<template>
  <main class="page">
    <section class="stephead">
      <div>
        <p class="nx-kicker">Langkah 2 dari 2</p>
        <h1 class="nx-title">Analisis &amp; keputusan</h1>
        <p class="lead">Ikuti langkahnya dari kiri ke kanan. Hermes merangkum bukti dan menghitung risiko. Keputusan akhir tetap di tangan Anda.</p>
      </div>
    </section>

    <section class="card report-head">
      <Gauge :value="risk ? risk.score : 0" :total="100" :tone="tone" :title="risk ? 'Skor risiko ' + risk.score + '/100' : 'Belum dihitung'" />
      <div class="rh-main">
        <div v-if="store.riskVerdict" class="verdictbar" :class="store.riskVerdict.key">
          <b>{{ store.riskVerdict.label }}</b><span>{{ store.riskVerdict.text }}</span>
        </div>
        <div class="banner" :class="tone">
          <span v-if="risk">Skor risiko <b>{{ risk.score }}/100 — {{ risk.level }}</b>. Verdict final: <b>{{ finalVerdict }}</b>.</span>
          <span v-else>Skor risiko belum dihitung. Kirim bukti lalu jalankan Hermes di tahap 2.</span>
        </div>
        <div class="row center-y"><code class="hash big">{{ c.code }}</code><small class="muted">dibuka {{ c.createdAt }} · {{ c.org }}</small></div>
        <input v-model="title" class="title-in" placeholder="Judul kasus, mis. Phishing 'Surat Panggilan' ke pegawai WKS-ARS-07" @input="save('title', title)">
        <textarea v-model="summary" rows="2" placeholder="Ringkasan laporan awal: siapa melapor, apa yang terjadi, kapan." @input="save('summary', summary)"></textarea>
      </div>
      <dl class="rh-meta">
        <div><dt>Artefak</dt><dd>{{ store.st.artifacts.length }}</dd></div>
        <div><dt>Bukti</dt><dd>{{ store.st.evidence.length }}</dd></div>
        <div><dt>Berbahaya</dt><dd class="hot">{{ flagged }}</dd></div>
        <div><dt>Keputusan</dt><dd>{{ Object.keys(store.st.decisions).length }}/{{ store.st.responses.length }}</dd></div>
      </dl>
    </section>

    <!-- Stepper -->
    <nav class="stepper" :style="{ '--fill': fill + '%' }">
      <button v-for="(t, i) in STEPS" :key="t.key" class="st" :class="{ on: tab === t.key, done: done(t.key) }" @click="tab = t.key">
        <i><svg v-if="done(t.key)" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg><template v-else>{{ i + 1 }}</template></i>
        <b>{{ t.label }}</b><small>{{ t.sub }}</small>
        <em v-if="badge(t.key)">{{ badge(t.key) }}</em>
      </button>
    </nav>

    <Transition name="pg" mode="out-in">
      <div :key="tab" class="stepbody">
        <div class="howto"><span class="howto-ic">?</span><p>{{ step.how }}</p></div>

        <template v-if="tab === 'ringkasan'">
          <section class="card"><HermesPanel /></section>
          <section class="card"><RiskPanel /></section>
        </template>

        <section v-if="tab === 'bukti'" class="card flush">
          <div class="card-h"><b>Bukti ternormalisasi</b><small class="muted">{{ store.st.evidence.length }} temuan dari {{ store.st.artifacts.length }} artefak</small>
            <button class="nx-btn ghost sm" @click="showJson = !showJson">{{ showJson ? "Lihat tabel" : "Lihat JSON" }}</button></div>
          <pre v-if="showJson" class="code tall" style="margin:12px">{{ evidenceJson }}</pre>
          <table v-else-if="store.st.evidence.length" class="list det">
            <thead><tr><th>Sumber</th><th>Indikator</th><th>Pemeriksa</th><th>Hasil</th></tr></thead>
            <tbody>
              <tr v-for="e in evidence" :key="e.id" class="clickable" @click="e.artifact && $router.push(`/threatlens/analisis/${e.artifact}`)">
                <td class="nowrap">{{ store.sourceTitle(e.source) }}<br><small class="muted">{{ e.host !== "-" ? e.host : "" }}</small></td>
                <td><div class="ind">{{ e.indicator }}</div><small class="muted">{{ e.detail }}</small></td>
                <td class="eng">{{ e.reference }}</td>
                <td class="res" :class="e.result"><span class="ri"></span>{{ LABEL[e.result] }}</td>
              </tr>
            </tbody>
          </table>
          <div v-else class="empty"><img src="/brand/mascot.png" alt="" class="empty-mascot"><p>Belum ada bukti.</p><RouterLink class="nx-btn" to="/threatlens">Kirim bukti pertama</RouterLink></div>
        </section>

        <section v-if="tab === 'cdr'" class="card"><CdrPanel /></section>
        <section v-if="tab === 'respons'" class="card"><ResponsePanel /></section>
        <section v-if="tab === 'laporan'" class="card"><ReviewPanel /></section>

        <div class="stepnav">
          <button v-if="idx > 0" class="nx-btn ghost" @click="tab = STEPS[idx - 1].key">&larr; {{ STEPS[idx - 1].label }}</button>
          <span></span>
          <button v-if="idx < STEPS.length - 1" class="nx-btn" @click="tab = STEPS[idx + 1].key">Lanjut: {{ STEPS[idx + 1].label }} &rarr;</button>
        </div>
      </div>
    </Transition>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCaseStore } from "@/stores/caseStore.js";
import { LABEL, RANK, isFlag } from "@/lib/verdict.js";
import Gauge from "@/components/threatlens/Gauge.vue";
import HermesPanel from "@/components/threatlens/HermesPanel.vue";
import RiskPanel from "@/components/threatlens/RiskPanel.vue";
import CdrPanel from "@/components/threatlens/CdrPanel.vue";
import ResponsePanel from "@/components/threatlens/ResponsePanel.vue";
import ReviewPanel from "@/components/threatlens/ReviewPanel.vue";

const STEPS = [
  { key: "bukti", label: "Periksa bukti", sub: "semua temuan", how: "Ini semua temuan dari bukti yang Anda kirim. Yang paling berbahaya ada di atas. Klik satu baris untuk melihat detailnya. Masih kurang? Tambah bukti di langkah 1." },
  { key: "ringkasan", label: "Analisis Hermes", sub: "skor risiko", how: "Tekan “Mulai investigasi”. Hermes mencocokkan bukti satu dengan yang lain. Kalau domain, IP, atau hash yang sama muncul di beberapa bukti, risikonya naik. Hasilnya skor 0–100. Anda juga bisa bertanya lewat kolom chat." },
  { key: "cdr", label: "Netralkan dokumen", sub: "opsional", how: "Buang makro dan bagian aktif dari dokumen, lalu jadikan PDF biasa yang aman dibagikan ke rekan kerja." },
  { key: "respons", label: "Putuskan tindakan", sub: "setujui / tolak", how: "Isi nama atau NIP Anda, lalu setujui atau tolak tiap usulan tindakan. Setujui hanya kalau buktinya kuat. Bukti yang “tidak terdeteksi” tidak otomatis diblokir." },
  { key: "laporan", label: "Laporan", sub: "unduh", how: "Ubah kesimpulan bila perlu, tulis alasan Anda, lalu unduh laporan. Semua tindakan tercatat." }
];
const store = useCaseStore();
const c = computed(() => store.st.case);
const risk = computed(() => store.st.risk);
const tab = ref(!store.st.evidence.length ? "bukti" : !c.value.agentDone ? "ringkasan" : store.st.responses.some(x => !store.st.decisions[x.id]) ? "respons" : "ringkasan");
const idx = computed(() => STEPS.findIndex(s => s.key === tab.value));
const step = computed(() => STEPS[idx.value]);
const showJson = ref(false);
const tone = computed(() => !risk.value ? "unknown" : { risk: "malicious", watch: "suspicious", safe: "clean", unknown: "unknown" }[store.riskVerdict.key]);
const flagged = computed(() => store.st.evidence.filter(e => isFlag(e.result)).length);
const finalVerdict = computed(() => c.value.verdict === "auto" ? risk.value?.level : c.value.verdict);
const evidence = computed(() => store.st.evidence.slice().sort((x, y) => RANK[y.result] - RANK[x.result] || y.severity - x.severity));
const evidenceJson = computed(() => JSON.stringify(store.st.evidence.map(e => ({ source: e.source, timestamp: e.timestamp, host: e.host, type: e.type, indicator: e.indicator, result: e.result, severity: e.severity, confidence: e.confidence, reference: e.reference })), null, 2));

const done = k => k === "bukti" ? store.st.evidence.length > 0
  : k === "ringkasan" ? !!c.value.agentDone
  : k === "cdr" ? store.st.artifacts.some(a => a.cdr?.job)
  : k === "respons" ? !!c.value.agentDone && store.st.responses.every(x => store.st.decisions[x.id])
  : k === "laporan" ? store.st.audit.some(a => /laporan|report/i.test(a.message)) : false;
const fill = computed(() => { let last = -1; STEPS.forEach((s, i) => { if (done(s.key)) last = i; }); return Math.max(0, last) / (STEPS.length - 1) * 100; });
const badge = k => k === "bukti" ? store.st.evidence.length || null
  : k === "respons" ? store.st.responses.filter(x => !store.st.decisions[x.id]).length || null
  : k === "cdr" ? store.st.artifacts.filter(a => a.cdr && !a.cdr.job).length || null : null;

const title = ref(c.value.title), summary = ref(c.value.summary);

// Datang dari "Lanjut ke analisis": langsung jalankan Hermes dengan bukti terbaru.
const route = useRoute(), router = useRouter();
onMounted(async () => {
  if (!route.query.run) return;
  router.replace("/threatlens/kasus");
  if (!store.st.evidence.length) return;
  tab.value = "ringkasan";
  await store.investigate();
  title.value = store.st.case.title; summary.value = store.st.case.summary;
});
const timers = {};
function save(k, v) { clearTimeout(timers[k]); timers[k] = setTimeout(() => store.patch({ [k]: v }), 500); }
</script>
