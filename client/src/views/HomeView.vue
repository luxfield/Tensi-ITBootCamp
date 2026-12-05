<template>
  <main class="page home">
    <!-- Kepala langkah -->
    <section class="stephead">
      <div>
        <p class="nx-kicker">Langkah 1 dari 2</p>
        <h1 class="nx-title">Kumpulkan bukti</h1>
        <p class="lead">Pilih satu jenis bukti yang ingin dicoba, lalu kirim. Hasilnya langsung terhubung ke langkah Analisis & keputusan.</p>
      </div>
      <div class="flowmini" aria-label="Alur kerja">
        <span class="on"><i>1</i>Kirim bukti</span><b></b><span :class="{ on: store.st.evidence.length }"><i>2</i>AI menganalisis</span><b></b><span :class="{ on: store.st.case.agentDone }"><i>3</i>Anda memutuskan</span>
      </div>
    </section>

    <!-- Pilih sumber bukti -->
    <section class="srcgrid">
      <button v-for="(t, i) in TABS" :key="t.key" class="srccard" :class="{ on: tab === t.key }" :style="{ '--d': i * 60 + 'ms' }" @click="tab = t.key">
        <span class="srcic" v-html="t.icon"></span>
        <b>{{ t.label }}</b>
        <small>{{ t.desc }}</small>
        <em v-if="count(t.key)">{{ count(t.key) }}</em>
      </button>
    </section>

    <div class="scanbox">
      <div v-if="tops.length" class="modepick" role="radiogroup" aria-label="Cara menganalisis">
        <label :class="{ on: !addMode }"><input v-model="addMode" type="radio" :value="false"><b>Analisis baru</b><small>Hasilnya hanya dari bukti yang akan Anda kirim.</small></label>
        <label :class="{ on: addMode }"><input v-model="addMode" type="radio" :value="true"><b>Tambahkan ke kasus {{ store.st.case.code }}</b><small>Digabung dengan {{ tops.length }} bukti yang sudah ada.</small></label>
      </div>
      <div class="scanbox-h"><span class="srcic sm" v-html="cur.icon"></span><b>{{ cur.label }}</b><small class="muted">{{ src.hint }}</small></div>

      <!-- Unggah file -->
      <label v-if="src.input === 'file'" class="dropzone" :class="{ over, busy }" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="onDrop">
        <input type="file" multiple :accept="src.accept" hidden @change="onPick">
        <svg class="dz-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 6h20l12 12v40H18z" /><path d="M38 6v12h12" /><path d="M34 48V30m-7 7l7-7 7 7" /></svg>
        <span class="nx-btn">{{ busy ? "Memeriksa…" : "Pilih file" }}</span>
        <small>Atau seret file ke kotak ini. Maksimal {{ store.meta.maxUploadMb }} MB.</small>
      </label>

      <!-- Teks: IOC, nomor HP, pesan -->
      <div v-else class="textscan">
        <textarea v-model="text" :rows="src.input === 'text' ? 6 : 3" :placeholder="PLACEHOLDER[tab]" spellcheck="false" @keydown.ctrl.enter="sendText"></textarea>
        <div class="row">
          <button class="nx-btn" :disabled="busy || !text.trim()" @click="sendText">{{ busy ? "Memeriksa…" : src.input === "text" ? "Periksa pesan" : "Periksa" }}</button>
          <label v-if="src.accept" class="nx-btn ghost">Unggah {{ src.accept }}<input type="file" multiple :accept="src.accept" hidden @change="onPick"></label>
          <small v-if="src.input === 'text'" class="muted">Ctrl+Enter untuk mengirim.</small>
        </div>
      </div>
      <p class="fineprint">File asli tidak disimpan. Yang dicatat hanya sidik jari berkas dan hasil pemeriksaannya di kasus <b>{{ store.st.case.code }}</b>. Contoh bukti ada di folder <code>bahan-uji/</code>.</p>
    </div>

    <!-- Riwayat analisis di kasus aktif -->
    <section class="card flush">
      <div class="card-h">
        <div><b>Bukti di kasus {{ store.st.case.code }}</b><small class="muted"> {{ tops.length }} kiriman · klik baris untuk melihat detail</small></div>
        <RouterLink class="nx-btn sm" :class="{ ghost: !tops.length }" to="/threatlens/kasus">Lanjut ke analisis &rarr;</RouterLink>
      </div>
      <table v-if="rows.length" class="list">
        <thead><tr><th style="width:70px">Deteksi</th><th>Nama / hash</th><th>Jenis</th><th>Sumber</th><th>Waktu</th><th>Hasil</th></tr></thead>
        <TransitionGroup tag="tbody" name="rowin">
          <tr v-for="r in rows" :key="r.a.id" class="clickable" :class="{ child: r.a.parentId }" @click="$router.push(`/threatlens/analisis/${r.a.id}`)">
            <td><Gauge :value="r.ratio.flagged" :total="r.ratio.total" small /></td>
            <td><div class="nm">{{ r.a.parentId ? "↳ " : "" }}{{ r.a.name }}</div><code class="hash">{{ r.a.kind.endsWith("-list") ? "" : r.a.sha256 }}</code></td>
            <td>{{ r.a.kindLabel }}<br><small class="muted">{{ r.a.kind.endsWith("-list") ? "" : fmtSize(r.a.size) }}</small></td>
            <td>{{ store.sourceTitle(r.a.source) }}</td>
            <td class="nowrap">{{ r.a.createdAt.slice(11) }}<br><small class="muted">{{ r.a.createdAt.slice(0, 10) }}</small></td>
            <td><span class="vpill" :class="r.a.verdict">{{ LABEL[r.a.verdict] }}</span></td>
          </tr>
        </TransitionGroup>
      </table>
      <div v-else class="empty">
        <img src="/brand/mascot.png" alt="" class="empty-mascot">
        <p>Belum ada bukti. Pilih salah satu jenis bukti di atas untuk memulai.</p>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCaseStore } from "@/stores/caseStore.js";
import { LABEL, ratio, fmtSize } from "@/lib/verdict.js";
import Gauge from "@/components/threatlens/Gauge.vue";

const IC = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
const TABS = [
  { key: "file", label: "File", desc: "Lampiran Word, PDF, email .eml", icon: IC('<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/>') },
  { key: "osint", label: "Alamat situs / IP", desc: "URL, domain, IP, atau hash berkas", icon: IC('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>') },
  { key: "content", label: "Pesan / Email", desc: "Teks WhatsApp, SMS, isi email", icon: IC('<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>') },
  { key: "endpoint", label: "Log komputer (Wazuh)", desc: "Berkas alert .json dari komputer korban", icon: IC('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>') },
  { key: "phone", label: "Nomor HP", desc: "Nomor pengirim pesan", icon: IC('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>') }
];
const PLACEHOLDER = {
  osint: "Satu per baris: alamat situs, domain, IP, atau hash SHA256",
  content: "Tempel isi pesan WhatsApp/SMS atau email di sini…",
  phone: "Nomor HP, satu per baris (mis. 0812-5550-0142)"
};

const store = useCaseStore(), router = useRouter(), route = useRoute();
// Bawaan: setiap kiriman jadi analisis baru agar hasilnya sesuai bukti yang dikirim.
const addMode = ref(!!route.query.tambah);
const prepare = async () => { if (!addMode.value) { await store.fresh(); addMode.value = false; } };
const tab = ref("file"), text = ref(""), busy = ref(false), over = ref(false);
const src = computed(() => store.meta.sources.find(s => s.key === tab.value));
const cur = computed(() => TABS.find(t => t.key === tab.value));
const count = k => store.st.artifacts.filter(a => a.source === k && !a.parentId).length;

const tops = computed(() => store.st.artifacts.filter(a => !a.parentId));
const rows = computed(() => {
  const kids = id => store.st.artifacts.filter(a => a.parentId === id).flatMap(k => [k, ...kids(k.id)]);
  return tops.value.slice().reverse().flatMap(a => [a, ...kids(a.id)])
    .map(a => ({ a, ratio: ratio(store.st.evidence.filter(e => e.artifact === a.id)) }));
});

async function upload(files) {
  if (!files.length) return;
  busy.value = true;
  await prepare();
  let id;
  for (const f of files) id = (await store.uploadFile(tab.value, f)) ?? id;
  busy.value = false;
  if (id && files.length === 1) router.push(`/threatlens/analisis/${id}`);
}
const onPick = e => { upload([...e.target.files]); e.target.value = ""; };
const onDrop = e => { over.value = false; upload([...e.dataTransfer.files]); };
async function sendText() {
  if (!text.value.trim()) return;
  busy.value = true;
  await prepare();
  const id = await store.submitText(tab.value, text.value);
  busy.value = false;
  if (id) { text.value = ""; router.push(`/threatlens/analisis/${id}`); }
}
</script>
