<template>
  <!-- Layar "Selamat": muncul saat pelindung Tensi berhasil menghentikan flashdisk merah (langkah 9). -->
  <Teleport to="body">
    <Transition name="sa">
      <div v-if="lab.safe" class="sa" @click.self="close">
        <div class="sa-confetti" aria-hidden="true"><i v-for="c in confetti" :key="c.i" :style="c.st"></i></div>
        <div class="sa-card" role="dialog" aria-modal="true">
          <div class="sa-badge"><svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z" /><path d="M8 12l3 3 5-6" /></svg></div>
          <h2>{{ lab.safe.full ? "Selamat, virusnya tidak bisa masuk!" : "Hampir aman: virusnya tertahan" }}</h2>
          <p class="sa-lead">{{ lab.safe.full ? "Flashdisk merah dicolok lagi, dan kali ini Tensi langsung menghentikannya." : "Keyboard palsu sempat mengetik, tapi perintahnya diblokir di lapisan terakhir." }}
            Dihentikan oleh: <b>{{ lab.safe.by || "pelindung Tensi" }}</b>.</p>

          <div class="sa-learn">
            <div><span>🔌</span><b>Apa isi flashdisk itu?</b><p>Bukan file, tapi <b>keyboard palsu</b> (USB Rubber Ducky). Begitu dicolok, ia mengetik perintah sendiri lebih dari 1000 huruf per detik.</p></div>
            <div><span>🦠</span><b>Apa yang dipasangnya?</b><p>Virus <b>{{ MALWARE.family }}</b>, jenis trojan pengunduh. Ia diam-diam menghubungi server penyerang lalu mengunduh program jahat berikutnya.</p></div>
            <div><span>🛡️</span><b>Kenapa sekarang aman?</b><p>Tensi hanya mengizinkan USB yang terdaftar dan mematikan keyboard yang mengetik tidak wajar. Flashdisk merah tidak ada di daftar.</p></div>
          </div>

          <div class="sa-tips"><b>Ingat 3 hal ini:</b>
            <ol><li>Jangan colok flashdisk temuan, walau labelnya menarik seperti “DATA GAJI”.</li>
              <li>Serahkan USB asing ke tim TI atau SOC.</li>
              <li>Kunci layar (Win+L) setiap meninggalkan komputer.</li></ol></div>

          <div class="sa-act">
            <button class="nx-btn" @click="next">Lanjut ke investigasi lanjutan</button>
            <button class="nx-btn ghost" @click="close">Tutup</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { lab } from "@/lab/labStore.js";
import { tasks } from "@/lab/tasks.js";
import { MALWARE } from "@/lab/malware.js";

const COLORS = ["#22c55e", "#facc15", "#38bdf8", "#f472b6", "#a78bfa"];
const confetti = Array.from({ length: 40 }, (_, i) => {
  const r = n => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { i, st: { left: (r(1) * 100) + "%", background: COLORS[i % COLORS.length], animationDelay: (r(2) * 1.2).toFixed(2) + "s", animationDuration: (2.2 + r(3) * 1.6).toFixed(2) + "s", transform: "rotate(" + Math.floor(r(4) * 360) + "deg)" } };
});

const close = () => { lab.safe = null; };
function next() { close(); tasks.open = true; }
</script>

<style>
.sa{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;background:radial-gradient(circle at 50% 40%,#064e3bcc,#020617ee);backdrop-filter:blur(4px);overflow:auto;padding:20px}
.sa-confetti{position:fixed;inset:0;pointer-events:none;overflow:hidden}
.sa-confetti i{position:absolute;top:-20px;width:9px;height:14px;border-radius:2px;animation:sa-fall linear infinite}
.sa-card{position:relative;width:min(720px,100%);background:#0b1220;border:1px solid #22c55e66;border-radius:20px;padding:26px 28px;color:#e5f3ec;box-shadow:0 0 0 6px #22c55e1a,0 30px 80px #0009;text-align:center;animation:sa-pop .45s cubic-bezier(.2,1.4,.4,1)}
.sa-badge{width:84px;height:84px;margin:-70px auto 8px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#34d399,#059669);box-shadow:0 10px 30px #05966988;animation:sa-pulse 1.8s ease-in-out infinite}
.sa-badge svg{width:46px;height:46px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.sa-card h2{margin:6px 0 6px;font-size:26px;color:#fff}
.sa-lead{margin:0 auto 16px;max-width:560px;color:#b7d7c8}
.sa-learn{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:left}
.sa-learn div{background:#111a2e;border:1px solid #1f2d4a;border-radius:14px;padding:12px;animation:sa-up .4s ease both}
.sa-learn div:nth-child(2){animation-delay:.1s}.sa-learn div:nth-child(3){animation-delay:.2s}
.sa-learn span{font-size:22px}.sa-learn div>b{display:block;margin:4px 0;color:#fff}.sa-learn p b{color:#fff}.sa-learn p{margin:0;font-size:13px;color:#a9bdd6;line-height:1.5}
.sa-tips{margin:14px 0 0;text-align:left;background:#052e1f;border:1px solid #14532d;border-radius:14px;padding:12px 16px}
.sa-tips ol{margin:6px 0 0;padding-left:20px;color:#c7f0d9;font-size:13.5px;line-height:1.7}
.sa-act{display:flex;gap:10px;justify-content:center;margin-top:18px}
.sa-enter-active,.sa-leave-active{transition:opacity .3s}.sa-enter-from,.sa-leave-to{opacity:0}
@keyframes sa-fall{to{transform:translateY(110vh) rotate(720deg)}}
@keyframes sa-pop{from{opacity:0;transform:scale(.85) translateY(20px)}}
@keyframes sa-up{from{opacity:0;transform:translateY(10px)}}
@keyframes sa-pulse{50%{box-shadow:0 0 0 10px #05966922,0 10px 30px #05966988}}
@media (max-width:720px){.sa-learn{grid-template-columns:1fr}}
</style>
