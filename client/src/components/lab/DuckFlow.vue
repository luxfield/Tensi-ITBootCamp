<template>
  <!-- Penjelasan visual alur serangan USB Rubber Ducky untuk pemula, sekaligus progres live dari uji di sandbox. -->
  <div class="df">
    <div class="df-steps">
      <div class="df-sum" :class="summary.cls">
        <b>{{ summary.title }}</b><span>{{ summary.text }}</span>
        <button class="df-play" @click="togglePlay">{{ playing ? "■ Berhenti" : "▶ Putar animasi alur" }}</button>
        <span class="df-pol">Pelindung aktif:
          <i :class="{ on: usb.pol.wl }" title="Whitelist perangkat">Daftar USB</i><i :class="{ on: usb.pol.ksi }" title="Deteksi keystroke injection">Cek kecepatan ketik</i><i :class="{ on: usb.pol.asr }" title="Microsoft Defender ASR">ASR</i>
        </span>
      </div>
      <ol>
        <li v-for="(s, i) in STEPS" :key="i" :class="[state(i + 1), { on: sel === i, demo: playing && sel === i }]" @click="pick(i)">
          <div class="df-art">
            <svg viewBox="0 0 120 60" aria-hidden="true" v-html="s.art"></svg>
            <span v-if="state(i + 1) === 'blocked'" class="df-shield" title="Dihentikan di sini">&#x1F6E1;</span>
          </div>
          <div class="df-t"><span class="df-n">{{ i + 1 }}</span><b>{{ s.title }}</b></div>
          <p>{{ s.short }}</p>
          <span class="df-st">{{ LABEL[state(i + 1)] }}</span>
        </li>
      </ol>
    </div>

    <div class="df-detail">
      <h4><span class="df-n">{{ sel + 1 }}</span>{{ cur.title }}</h4>
      <div class="df-box what"><b>Apa yang terjadi?</b>{{ cur.what }}</div>
      <div class="df-box like"><b>&#x1F4A1; Ibaratnya</b>{{ cur.like }}</div>
      <div class="df-box stop"><b>&#x1F6E1; Cara menghentikannya</b>{{ cur.stop }}</div>
      <p v-if="state(sel + 1) === 'blocked'" class="df-hit">Pada uji tadi, serangan berhenti di sini oleh <b>{{ sb.duck.by }}</b>.</p>
      <details class="df-tech">
        <summary>Detail teknis (untuk analis)</summary>
        <dl>
          <dt>MITRE ATT&amp;CK</dt><dd>{{ cur.mitre }}</dd>
          <dt>Jejak yang terekam</dt><dd>{{ cur.detect }}</dd>
        </dl>
        <pre v-if="cur.code" class="df-code">{{ cur.code }}</pre>
      </details>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { sb } from "@/lab/sandbox.js";
import { usb } from "@/lab/usbSim.js";
import { VID, DOM, IP } from "@/lab/labData.js";

/* Potongan gambar SVG sederhana (viewBox 120x60). */
const LAPTOP = '<rect x="6" y="10" width="44" height="30" rx="3" fill="#2a3344" stroke="#6c7a93"/><rect x="10" y="14" width="36" height="22" fill="#1a4b8c"/><rect x="2" y="40" width="52" height="5" rx="2" fill="#56627a"/>';
const STICK = (x, y, label = "GAJI") => `<g transform="translate(${x} ${y})"><rect x="0" y="3" width="9" height="8" fill="#b9c1cf"/><rect x="9" y="0" width="34" height="14" rx="3" fill="#22252c" stroke="#f2c94c"/><rect x="13" y="3" width="20" height="8" rx="1" fill="#f2c94c"/><text x="23" y="9.5" font-size="5" text-anchor="middle" font-family="sans-serif" font-weight="700" fill="#222">${label}</text></g>`;
const KEYS = (x, y, lit) => { let k = `<rect x="${x}" y="${y}" width="56" height="26" rx="3" fill="#2a3344" stroke="#6c7a93"/>`; for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) k += `<rect x="${x + 3 + c * 7.4}" y="${y + 3 + r * 7.4}" width="6" height="6" rx="1" fill="${lit && (r * 7 + c) % 3 === 0 ? "#ffb547" : "#56627a"}"/>`; return k; };

const STEPS = [
  {
    title: "Flashdisk dicolok",
    short: "Pegawai menemukan flashdisk \"DATA GAJI\" lalu mencoloknya karena penasaran.",
    art: LAPTOP + STICK(70, 20) + '<path d="M66 27h-8" stroke="#ff6b70" stroke-width="2.5"/><path d="M60 22l-5 5 5 5" fill="none" stroke="#ff6b70" stroke-width="2.5"/><text x="96" y="52" font-size="9" text-anchor="middle" fill="#ffb547">?</text>',
    what: "Penyerang sengaja meninggalkan flashdisk di lobi atau parkiran dengan label yang membuat penasaran, misalnya \"DATA GAJI 2026\". Serangan dimulai saat seseorang mencoloknya. Tidak perlu membuka file apa pun.",
    like: "Seperti menerima paket tanpa nama pengirim lalu langsung dibuka di dalam kantor.",
    stop: "Jangan pernah mencolok flashdisk temuan. Serahkan ke tim TI/keamanan.",
    mitre: "T1200 Hardware Additions", detect: "Security 6416: perangkat eksternal baru dikenali (Wazuh Hardware-Guard)."
  },
  {
    title: "Menyamar jadi keyboard",
    short: "Komputer mengira benda itu keyboard, bukan flashdisk, jadi langsung dipercaya.",
    art: STICK(6, 23) + '<path d="M52 30h12" stroke="#9aa6bb" stroke-width="2"/><path d="M60 25l6 5-6 5" fill="none" stroke="#9aa6bb" stroke-width="2"/>' + KEYS(70, 17) + '<text x="98" y="56" font-size="7" text-anchor="middle" fill="#ffb547" font-family="sans-serif">"Saya keyboard"</text>',
    what: `Di dalamnya bukan memori, melainkan chip kecil (di sini Arduino ${VID}) yang mengaku sebagai keyboard. Windows selalu memercayai keyboard tanpa bertanya, dan antivirus tidak memeriksa ketikan karena tidak ada file yang dipindai.`,
    like: "Seperti penyusup yang memakai seragam petugas: satpam membiarkannya masuk karena seragamnya terlihat resmi.",
    stop: "Pasang daftar perangkat yang diizinkan (whitelist). USB yang tidak terdaftar ditolak sejak awal. Aktifkan di Tensi, tab Kontrol USB.",
    mitre: "T1200 · HID", detect: "Kernel-PnP / Security 6416 kelas Keyboard dari VID tak dikenal; 6423 jika diblokir kebijakan."
  },
  {
    title: "Mengetik sendiri, super cepat",
    short: "\"Keyboard palsu\" mengetik perintah ±1000 huruf per detik, lebih cepat dari mata berkedip.",
    art: KEYS(6, 20, true) + '<path d="M70 12l-8 18h8l-6 18 16-24h-9l7-12z" fill="#ffb547"/><text x="98" y="26" font-size="8" text-anchor="middle" fill="#e8edf6" font-family="sans-serif" font-weight="700">1000</text><text x="98" y="36" font-size="6.5" text-anchor="middle" fill="#9aa6bb" font-family="sans-serif">huruf/detik</text>',
    what: "Begitu dianggap keyboard, alat ini menjalankan skrip yang sudah diprogram: membuka kotak Run (Win+R), mengetik perintah, lalu menekan ENTER. Semuanya selesai dalam 1–2 detik, sebelum korban sempat sadar. Jika layar terkunci, ketikannya masuk ke kolom password dan gagal.",
    like: "Seperti ada orang tak terlihat yang meminjam keyboard Anda sedetik untuk mengetik perintah jahat.",
    stop: "Aktifkan \"cek kecepatan ketik\" di Tensi (tab Kontrol USB): keyboard baru yang mengetik tidak wajar (lebih dari 30 huruf/detik) langsung dimatikan. Kunci layar (Win+L) saat meninggalkan meja juga membantu.",
    mitre: "T1059 · T1056", detect: "Tensi 4101: kecepatan ketik tak wajar dari perangkat HID baru.",
    code: "DELAY 500\nGUI r\nDELAY 200\nSTRING powershell -nop -w hidden -enc JABjAD0ATgBl...\nENTER"
  },
  {
    title: "Program jahat berjalan diam-diam",
    short: "Perintah tadi menjalankan PowerShell tanpa jendela, jadi korban tidak melihat apa pun.",
    art: '<rect x="18" y="8" width="62" height="42" rx="3" fill="#012456" stroke="#9aa6bb" stroke-dasharray="4 3" opacity=".75"/><text x="26" y="26" font-size="10" fill="#e8edf6" font-family="monospace">&gt;_</text><rect x="26" y="32" width="40" height="3" fill="#56627a"/><rect x="26" y="38" width="28" height="3" fill="#56627a"/><g transform="translate(88 18)"><path d="M0 12c6-10 22-10 28 0-6 10-22 10-28 0z" fill="none" stroke="#ff6b70" stroke-width="2.5"/><circle cx="14" cy="12" r="4" fill="#ff6b70"/><path d="M2 24L26 0" stroke="#ff6b70" stroke-width="2.5"/></g>',
    what: "Perintah yang diketik membuka PowerShell (alat bawaan Windows) dalam mode tersembunyi, dengan isi perintah yang disamarkan (di-encode) agar sulit dibaca. Layar terlihat normal, padahal program jahat sudah berjalan.",
    like: "Seperti pencuri yang masuk saat lampu dimatikan: ada di dalam rumah, tapi tidak terlihat.",
    stop: "Di Tensi, tab Kontrol USB, nyalakan “Blokir PowerShell tersembunyi”. Perintah PowerShell yang disamarkan atau disembunyikan akan diblokir.",
    mitre: "T1059.001 · T1027", detect: "Sysmon EID 1: powershell.exe -enc dengan parent explorer.exe; Defender 1121 jika diblokir ASR."
  },
  {
    title: "Menghubungi penyerang",
    short: "Komputer terhubung ke server penyerang dan mengunduh malware tahap berikutnya.",
    art: LAPTOP + '<path d="M58 25h22" stroke="#ff6b70" stroke-width="2.5" stroke-dasharray="4 3"/><path d="M76 20l6 5-6 5" fill="none" stroke="#ff6b70" stroke-width="2.5"/><rect x="88" y="8" width="26" height="40" rx="3" fill="#3a1b22" stroke="#ff6b70"/><circle cx="101" cy="22" r="7" fill="#e8edf6"/><circle cx="98.5" cy="21" r="1.8" fill="#3a1b22"/><circle cx="103.5" cy="21" r="1.8" fill="#3a1b22"/><rect x="97" y="28" width="8" height="4" fill="#e8edf6"/><rect x="92" y="38" width="18" height="3" fill="#ff6b70"/>',
    what: `Program tersembunyi menghubungi server milik penyerang (${DOM}, ${IP}) lalu mengunduh malware berikutnya, misalnya untuk mencuri password atau mengendalikan komputer dari jauh. Alamat yang sama juga muncul di email phishing "Surat Panggilan", sehingga keduanya bisa dihubungkan.`,
    like: "Seperti pencuri yang sudah di dalam rumah lalu menelepon komplotannya untuk membawa peralatan.",
    stop: "Blokir alamat penyerang lewat usulan tindakan di ThreatLens, putuskan komputer dari jaringan, cabut flashdisk, lalu ganti password pengguna.",
    mitre: "T1071.001 · T1105", detect: "Sysmon EID 22 (DNS) & EID 3 (koneksi) → alert Wazuh → AI ThreatLens mencocokkannya dengan jejak dari email dan daftar ancaman."
  }
];
const LABEL = { idle: "belum terjadi", done: "terjadi", blocked: "dihentikan", skip: "tidak terjadi" };

function state(n) {
  const d = sb.duck;
  if (!d.stage) return "idle";
  if (d.blockedAt) return n < d.blockedAt ? "done" : n === d.blockedAt ? "blocked" : "skip";
  return n <= d.stage ? "done" : "idle";
}

const sel = ref(0);
const cur = computed(() => STEPS[sel.value]);
watch(() => sb.duck.stage, s => { if (s && !playing.value) sel.value = s - 1; });

/* Animasi: sorot tahap 1 sampai 5 bergantian agar pemula bisa mengikuti alurnya. */
const playing = ref(false);
let timer;
function stopPlay() { playing.value = false; clearInterval(timer); }
function togglePlay() {
  if (playing.value) return stopPlay();
  playing.value = true; sel.value = 0;
  timer = setInterval(() => { if (sel.value >= STEPS.length - 1) stopPlay(); else sel.value++; }, 4000);
}
function pick(i) { stopPlay(); sel.value = i; }
onBeforeUnmount(stopPlay);

const summary = computed(() => {
  const d = sb.duck;
  if (!d.stage) return { cls: "", title: "Bagaimana flashdisk bisa meretas komputer?", text: "Ikuti 5 langkah di bawah, atau colokkan flashdisk \"DATA GAJI 2026\" untuk melihatnya terjadi langsung." };
  if (d.blockedAt) return { cls: "good", title: `Serangan dihentikan di langkah ${d.blockedAt}`, text: `oleh ${d.by}.` };
  if (d.stage >= 5) return { cls: "bad", title: "Serangan berhasil sampai akhir", text: "Komputer sudah dikuasai penyerang. Aktifkan pelindung di Tensi (tab Kontrol USB) lalu coba lagi." };
  return { cls: "warn", title: `Sedang berlangsung: langkah ${d.stage}`, text: STEPS[d.stage - 1].title + "…" };
});
</script>
