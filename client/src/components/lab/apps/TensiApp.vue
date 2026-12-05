<template>
  <!-- Tensi Endpoint Protection: status, pemindaian, riwayat ancaman, asisten AI, dan materi belajar. -->
  <div class="tn">
    <nav class="tn-nav">
      <div class="tn-brand"><span class="tn-logo">T</span><span><b>Tensi</b><small>Endpoint Protection</small></span></div>
      <button v-for="t in TABS" :key="t[0]" :class="{ on: tab === t[0] }" @click="go(t[0])">
        <span class="tn-ic" v-html="t[2]"></span>{{ t[1] }}<i v-if="t[0] === 'history' && active.length" class="tn-dot">{{ active.length }}</i>
      </button>
      <div class="tn-ver">Versi mesin 3.2.1 · definisi 2026.11.23</div>
    </nav>

    <main class="tn-main">
      <!-- Perlindungan -->
      <section v-if="tab === 'home'" class="tn-page">
        <div class="tn-hero" :class="heroCls">
          <div class="tn-shield"><svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z" /><path v-if="heroCls === 'ok'" d="M8 12l3 3 5-6" /><path v-else d="M12 7v6M12 16.5v.5" /></svg></div>
          <div>
            <h2>{{ heroTitle }}</h2>
            <p>{{ heroText }}</p>
            <div class="tn-hero-act">
              <button v-if="active.length" class="tn-btn red" @click="clean">Karantina &amp; bersihkan</button>
              <button v-if="active.length" class="tn-btn ghost" @click="go('learn')">Lihat solusi</button>
            </div>
          </div>
        </div>

        <div v-if="active.length" class="tn-threat">
          <div class="tn-threat-h"><b>Ancaman ditemukan</b><span>{{ active.length }} aktif</span></div>
          <div v-for="(d, i) in active" :key="i" class="tn-row mal"><span class="tn-sev">Berbahaya</span><div><b>{{ d.name }}</b><small>{{ d.where }}</small></div><em>{{ d.at }}</em></div>
          <p class="tn-note">{{ MALWARE.summary }}</p>
        </div>

        <div class="tn-card">
          <h3>Pindai komputer</h3>
          <div v-if="tensi.scan" class="tn-scan">
            <div class="tn-scan-top"><b>Pemindaian {{ tensi.scan.kind === "full" ? "penuh" : "cepat" }}… {{ tensi.scan.progress }}%</b><button class="tn-link" @click="stopScan">Batal</button></div>
            <div class="tn-bar"><i :style="{ width: tensi.scan.progress + '%' }" :class="{ bad: tensi.scan.found }"></i></div>
            <small>{{ tensi.scan.count.toLocaleString("id-ID") }} objek · {{ tensi.scan.file }}</small>
            <small v-if="tensi.scan.found" class="tn-found">⚠ {{ tensi.scan.found }} ancaman ditemukan</small>
          </div>
          <div v-else class="tn-scan-opts">
            <button class="tn-opt" @click="scan('quick')"><b>Pindai cepat</b><span>Memori, folder Temp, startup, perangkat USB · ±4 detik</span></button>
            <button class="tn-opt" @click="scan('full')"><b>Pindai penuh</b><span>Semua file dan registry · ±8 detik</span></button>
          </div>
          <p v-if="tensi.lastScan && !tensi.scan" class="tn-last" :class="{ bad: tensi.lastScan.found }">
            Pindai terakhir {{ tensi.lastScan.at }} ({{ tensi.lastScan.kind === "full" ? "penuh" : "cepat" }}): {{ tensi.lastScan.count.toLocaleString("id-ID") }} objek,
            <b>{{ tensi.lastScan.found ? tensi.lastScan.found + " ancaman" : "tidak ada ancaman" }}</b>.
          </p>
        </div>

        <div class="tn-grid3">
          <div class="tn-mini"><b>Perlindungan real-time</b><label class="tn-sw"><input v-model="tensi.realtime" type="checkbox"><i></i>{{ tensi.realtime ? "Aktif" : "Mati" }}</label></div>
          <div class="tn-mini"><b>Kontrol perangkat USB</b><span>{{ usb.pol.applied && (usb.pol.wl || usb.pol.ksi) ? "Kebijakan aktif" : "Belum ada kebijakan" }}</span><button class="tn-link" @click="go('usb')">Atur di Kontrol USB ›</button></div>
          <div class="tn-mini"><b>Terhubung ke SIEM</b><span>Deteksi dikirim ke Wazuh</span><button class="tn-link" @click="openApp('wazuh', 'malware')">Lihat di Wazuh ›</button></div>
        </div>
      </section>

      <!-- Kontrol USB: log perangkat, perangkat terhubung, pelindung -->
      <section v-else-if="tab === 'usb'" class="tn-page">
        <h2 class="tn-h">Kontrol USB</h2>
        <p class="tn-sub">Lihat log perangkat yang dicolok, lalu pasang pelindung agar flashdisk berbahaya tidak bisa masuk lagi.</p>

        <div class="tn-card">
          <h3>1. Log perangkat</h3>
          <p class="tn-hint">Perhatikan Event <b>6416</b>: flashdisk merah tercatat sebagai <b>Keyboard</b>, bukan penyimpanan. Flashdisk biasa tidak pernah mengaku keyboard.</p>
          <div class="tn-logbox"><table class="tn-t"><thead><tr><th>Waktu</th><th>Event</th><th>Sumber</th><th>Pesan</th></tr></thead>
            <tbody>
              <tr v-for="(l, i) in usb.log" :key="i" :class="{ warn: l.lvl === 'warn', key: l.id === 6416 }"><td>{{ l.t }}</td><td>{{ l.id }}</td><td>{{ l.src }}</td><td class="mono">{{ l.msg }}</td></tr>
              <tr v-if="!usb.log.length"><td colspan="4" class="tn-empty">Belum ada perangkat yang dicolok.</td></tr>
            </tbody></table></div>
        </div>

        <div class="tn-card">
          <h3>2. Perangkat yang sedang terhubung</h3>
          <div v-for="d in devices" :key="d.InstanceId" class="tn-row" :class="{ mal: d.Class === 'Keyboard' }">
            <span class="tn-sev" :class="{ ok: d.Status === 'OK' && d.Class !== 'Keyboard' }">{{ d.Class }}</span>
            <div><b>{{ d.FriendlyName }}</b><small>{{ d.InstanceId }} · status {{ d.Status }}</small></div>
          </div>
          <p v-if="!devices.length" class="tn-hint">Tidak ada perangkat USB yang tercolok.</p>
        </div>

        <div class="tn-card">
          <h3>3. Pasang pelindung</h3>
          <label class="tn-chk"><input v-model="draft.wl" type="checkbox"><span><b>Hanya izinkan USB yang terdaftar (whitelist)</b><small>USB di luar daftar di bawah langsung ditolak, sebelum sempat bekerja.</small></span></label>
          <label class="tn-lbl">Daftar USB yang diizinkan (satu VID/PID per baris, keterangan setelah #)
            <textarea v-model="draft.list" rows="3" spellcheck="false"></textarea></label>
          <button class="tn-link" @click="addOffice">+ Tambahkan flashdisk kantor (VID_0781&amp;PID_5583)</button>
          <label class="tn-chk"><input v-model="draft.ksi" type="checkbox"><span><b>Matikan keyboard yang mengetik terlalu cepat</b><small>Manusia mengetik ±8 huruf per detik. Keyboard palsu mengetik lebih dari 1000. Batasnya 30.</small></span></label>
          <label class="tn-chk"><input v-model="draft.asr" type="checkbox"><span><b>Blokir PowerShell tersembunyi</b><small>Lapisan terakhir jika keyboard palsu sempat lolos.</small></span></label>
          <div class="tn-apply"><button class="tn-btn" @click="apply">Terapkan pelindung</button>
            <span :class="usb.pol.applied ? 'tn-ok' : 'tn-muted'">{{ usb.pol.applied ? "Pelindung aktif sejak diterapkan" : "Belum ada pelindung yang diterapkan" }}</span></div>
          <p class="tn-hint">Setelah diterapkan, cabut lalu colokkan lagi flashdisk merah untuk menguji.</p>
        </div>
      </section>

      <!-- Riwayat -->
      <section v-else-if="tab === 'history'" class="tn-page">
        <h2 class="tn-h">Riwayat perlindungan</h2>
        <p class="tn-sub">Semua ancaman yang ditemukan Tensi di {{ machine.name }}.</p>
        <div class="tn-card flush">
          <table class="tn-t"><thead><tr><th>Waktu</th><th>Ancaman</th><th>Lokasi</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="(d, i) in tensi.detections" :key="i"><td>{{ d.at }}</td><td><b>{{ d.name }}</b></td><td class="mono">{{ d.where }}</td>
                <td><span class="tn-pill" :class="d.status">{{ d.status }}</span></td></tr>
              <tr v-if="!tensi.detections.length"><td colspan="4" class="tn-empty">Belum ada ancaman. Colokkan flashdisk merah untuk memulai simulasi.</td></tr>
            </tbody></table>
        </div>
      </section>

      <!-- Asisten AI -->
      <section v-else-if="tab === 'ai'" class="tn-page tn-chat">
        <div class="tn-chat-h"><h2 class="tn-h">Tensi AI</h2><span class="tn-model" :class="{ on: model }">{{ model ? "AI: " + model : "Mode lokal (AI belum diatur)" }}</span></div>
        <div ref="logEl" class="tn-log">
          <div v-for="(m, i) in chat" :key="i" class="tn-msg" :class="m.role"><span>{{ m.role === "user" ? "Anda" : "Tensi AI" }}</span><p>{{ m.content }}</p></div>
          <div v-if="busy" class="tn-msg assistant"><span>Tensi AI</span><p class="tn-typing"><i></i><i></i><i></i></p></div>
        </div>
        <div class="tn-chips"><button v-for="q in QUICK" :key="q" :disabled="busy" @click="ask(q)">{{ q }}</button></div>
        <form class="tn-ask" @submit.prevent="ask(input)"><input v-model="input" placeholder="Tanyakan sesuatu tentang malware ini…" :disabled="busy"><button class="tn-btn" :disabled="busy || !input.trim()">Kirim</button></form>
        <small class="tn-foot">AI diatur dari tombol “AI” di ThreatLens (mis. DeepSeek). Tanpa AI, Tensi menjawab dari basis pengetahuan lokal.</small>
      </section>

      <!-- Belajar -->
      <section v-else class="tn-page">
        <h2 class="tn-h">Belajar: {{ MALWARE.family }} &amp; jenis-jenis malware</h2>
        <div class="tn-seg"><button v-for="s in LEARN" :key="s[0]" :class="{ on: learn === s[0] }" @click="learn = s[0]">{{ s[1] }}</button></div>

        <ol v-if="learn === 'detect'" class="tn-steps"><li v-for="(x, i) in DETECT_STEPS" :key="i" :style="{ '--d': i * 60 + 'ms' }"><b>{{ x.t }}</b><p>{{ x.d }}</p></li></ol>
        <ol v-else-if="learn === 'fix'" class="tn-steps fix"><li v-for="(x, i) in FIX_STEPS" :key="i" :style="{ '--d': i * 60 + 'ms' }"><b>{{ x.t }}</b><p>{{ x.d }}</p></li></ol>
        <div v-else class="tn-types">
          <article v-for="(x, i) in MALWARE_TYPES" :key="x.n" class="tn-type" :class="{ here: /Trojan|BadUSB/.test(x.n) }" :style="{ '--d': i * 50 + 'ms' }">
            <div class="tn-type-h"><span>{{ x.ic }}</span><b>{{ x.n }}</b><em v-if="/Trojan|BadUSB/.test(x.n)">di kasus ini</em></div>
            <p>{{ x.what }}</p>
            <small>Ciri-ciri</small><ul><li v-for="c in x.sign" :key="c">{{ c }}</li></ul>
            <small>Solusi</small><p class="tn-fix">{{ x.fix }}</p>
          </article>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { lab, machine, openApp, openStage, toast } from "@/lab/labStore.js";
import { usb, unplug, localPnp, applyPolicy } from "@/lab/usbSim.js";
import { reactive } from "vue";
import { tensi, runScan, stopScan, cleanUp } from "@/lab/tensi.js";
import { MALWARE, DETECT_STEPS, FIX_STEPS, MALWARE_TYPES, AI_CONTEXT, localAnswer } from "@/lab/malware.js";
import { markTask } from "@/lab/tasks.js";
import { api } from "@/lib/api.js";

const I = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
const TABS = [
  ["home", "Perlindungan", I('<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/>')],
  ["history", "Riwayat", I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')],
  ["usb", "Kontrol USB", I('<path d="M12 2v14M8 6l4-4 4 4"/><rect x="8" y="16" width="8" height="6" rx="1"/>')],
  ["ai", "Asisten AI", I('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>')],
  ["learn", "Belajar", I('<path d="M3 6l9-3 9 3-9 3z"/><path d="M7 8v6c3 2 7 2 10 0V8"/>')]
];
const LEARN = [["detect", "Cara mendeteksi"], ["fix", "Solusi"], ["types", "Jenis & ciri malware"]];
const QUICK = ["Apa itu NusaLoader?", "Bagaimana cara mendeteksi malware ini?", "Apa solusinya?", "Apa saja jenis-jenis malware dan cirinya?"];

const tab = ref("home"), learn = ref("detect"), input = ref(""), busy = ref(false), model = ref(""), logEl = ref(null);
const chat = ref([{ role: "assistant", content: "Halo, saya Tensi AI. Saya bisa menjelaskan ancaman yang ditemukan, cara mendeteksinya, solusinya, dan jenis-jenis malware. Pilih pertanyaan di bawah atau ketik sendiri." }]);

const active = computed(() => tensi.detections.filter(d => d.status === "aktif"));
const heroCls = computed(() => active.value.length ? "bad" : tensi.detections.length ? "warn" : "ok");
const heroTitle = computed(() => active.value.length ? "Tensi menemukan ancaman" : tensi.detections.length ? "Ancaman sudah ditangani" : "Perangkat Anda terlindungi");
const heroText = computed(() => active.value.length ? `${active.value.length} ancaman aktif, termasuk keluarga ${MALWARE.family}. Segera karantina, lalu baca solusinya.`
  : tensi.detections.length ? "Tidak ada ancaman aktif. Periksa riwayat dan pasang pertahanan USB agar tidak terulang." : "Tidak ada ancaman. Perlindungan real-time aktif.");

function go(t) {
  tab.value = t;
  if (t === "learn") markTask("learn");
  if (t === "usb") markTask("guard");
}
const devices = computed(() => localPnp());
// Draf pelindung; baru berlaku setelah "Terapkan pelindung".
const draft = reactive({ wl: usb.pol.wl, ksi: usb.pol.ksi, asr: usb.pol.asr, list: usb.pol.list.join("\n") });
function addOffice() { if (!/VID_0781&PID_5583/i.test(draft.list)) draft.list = (draft.list.trim() + "\nVID_0781&PID_5583  # Flashdisk kantor SLN-USB-0117").trim(); }
function apply() {
  if (!draft.wl && !draft.ksi && !draft.asr) { toast("Pilih minimal satu pelindung dulu."); return; }
  applyPolicy(draft);
}
async function scan(kind) {
  const n = await runScan(kind);
  if (n == null) return;
  toast(n ? `Tensi: ${n} ancaman ditemukan. Tekan “Karantina & bersihkan”.` : "Tensi: tidak ada ancaman ditemukan.");
}
function clean() {
  const n = cleanUp(unplug);
  if (n) { lab.av = null; usb.result = { kind: "good", title: "Malware dibersihkan", text: "Tensi menghentikan " + MALWARE.family + " dan mengkarantina stage2.ps1. Langkah berikutnya: pasang pelindung di tab Kontrol USB agar tidak terulang." }; }
  toast(n ? `Tensi: ${MALWARE.family} dikarantina dan flashdisk dicabut.` : "Tidak ada ancaman aktif.");
}

async function ask(q) {
  q = String(q || "").trim(); if (!q || busy.value) return;
  input.value = ""; chat.value.push({ role: "user", content: q }); busy.value = true; markTask("ask");
  scrollEnd();
  const state = "\nKondisi saat ini: " + (tensi.detections.length ? tensi.detections.map(d => `${d.name} (${d.status}) di ${d.where}`).join("; ") : "belum ada deteksi");
  let answer = "";
  try {
    const r = await api.post("/lab/assist", { context: AI_CONTEXT + state, messages: chat.value.slice(1).map(m => ({ role: m.role, content: m.content })) });
    if (r.mode === "llm" && r.answer) { answer = r.answer; model.value = r.model; }
  } catch { /* server tidak terjangkau: pakai jawaban lokal */ }
  if (!answer) { await new Promise(r => setTimeout(r, 500)); answer = localAnswer(q); }
  chat.value.push({ role: "assistant", content: answer }); busy.value = false;
  scrollEnd();
}
const scrollEnd = () => nextTick(() => { if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight; });

watch(() => openStage.tensi, p => { if (p) { go(p); openStage.tensi = null; } }, { immediate: true });
onMounted(async () => {
  if (tensi.detections.length) markTask("tensi");
  try { const c = await api.get("/ai/config"); if (c.enabledNow) model.value = c.provider + "/" + c.model; } catch { /* abaikan */ }
});
watch(() => tensi.detections.length, n => { if (n) markTask("tensi"); });
</script>
