<template>
  <!-- Halaman pembuka: logo, nama, definisi singkat, tombol Mulai. -->
  <div class="ld" :class="{ leaving }">
    <SpaceBg grid />
    <main class="ld-main">
      <div class="ld-mascot">
        <span class="ld-halo"></span>
        <img src="/brand/mascot.png" alt="Maskot Adhyaksa ThreatLens" draggable="false">
        <span class="ld-shadow"></span>
      </div>
      <p class="nx-kicker ld-kick">Adhyaksa</p>
      <h1 class="ld-name"><span>Threat</span><span>Lens</span></h1>
      <p class="ld-def">
        Laboratorium latihan penanganan insiden siber: seorang pegawai menerima email phishing berlampiran Word bermakro,
        lalu flashdisk asing yang ternyata keyboard palsu dicolokkan ke komputernya.
        Anda berperan sebagai analis SOC yang mengumpulkan bukti, menemukan indikator serangan, menghitung risiko, dan memutuskan tindakan.
      </p>
      <a class="nx-btn lg ld-go" href="/lab" @click.prevent="go">
        Mulai
        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </a>
    </main>
  </div>
</template>

<script setup>
import "@/styles/theme.css";
import { ref } from "vue";
import SpaceBg from "@/components/ui/SpaceBg.vue";

const leaving = ref(false);
// Animasi keluar singkat lalu muat halaman desktop (pemuatan penuh agar CSS halaman tidak bercampur).
function go() { leaving.value = true; setTimeout(() => { location.href = "/lab"; }, 650); }
</script>

<style>
body{margin:0;background:#07051c}
html,body{height:100%;overflow:hidden}
.ld{position:relative;height:100vh;height:100dvh;display:grid;place-items:center;overflow:hidden;color:var(--nx-tx);font-family:var(--nx-font)}
.ld-main{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;padding:2vh 24px;max-width:760px;max-height:100%;box-sizing:border-box}
.ld-mascot{position:relative;height:clamp(110px,28vh,236px);aspect-ratio:230/236;margin-bottom:.5vh;animation:ld-in .9s var(--nx-ease) both}
.ld-mascot img{position:relative;z-index:1;width:100%;height:100%;object-fit:contain;animation:ld-bob 3.6s ease-in-out infinite;filter:drop-shadow(0 18px 30px #ff2d4a55)}
.ld-halo{position:absolute;inset:-30px;border-radius:50%;background:radial-gradient(circle,#7b4dff66,#ff2d4a22 45%,transparent 70%);animation:ld-halo 3.6s ease-in-out infinite}
.ld-shadow{position:absolute;left:50%;bottom:-1.6vh;width:65%;height:2vh;margin-left:-32.5%;border-radius:50%;background:#000a;filter:blur(6px);animation:ld-sh 3.6s ease-in-out infinite}
.ld-kick{margin:clamp(10px,2.6vh,22px) 0 .7vh;animation:ld-up .7s .25s var(--nx-ease) both;letter-spacing:.6em;color:#ff8da0}
.ld-name{margin:0;font:800 clamp(38px,min(8vw,10vh),84px)/1 var(--nx-head);letter-spacing:.01em;animation:ld-up .7s .35s var(--nx-ease) both}
.ld-name span:first-child{color:#fff;text-shadow:0 0 18px #ffffff44}
.ld-name span:last-child{color:var(--nx-red);text-shadow:0 0 22px #ff2d4a88}
.ld-def{margin:clamp(10px,2.4vh,20px) 0 clamp(14px,4vh,34px);max-width:640px;font-size:clamp(13.5px,2vh,16.5px);line-height:1.65;color:#d2cdf5;animation:ld-up .7s .5s var(--nx-ease) both}
.ld-go{animation:ld-up .7s .65s var(--nx-ease) both,ld-glow 2.4s 1.4s ease-in-out infinite}
.ld.leaving .ld-main{transition:transform .6s var(--nx-ease),opacity .6s;transform:scale(1.15);opacity:0}
.ld.leaving .sp-bg{transition:filter .6s;filter:brightness(2.2) blur(2px)}
@keyframes ld-in{from{opacity:0;transform:translateY(40px) scale(.7) rotate(-8deg)}}
@keyframes ld-up{from{opacity:0;transform:translateY(22px)}}
@keyframes ld-bob{50%{transform:translateY(-12px) rotate(-1.5deg)}}
@keyframes ld-sh{50%{transform:scale(.8);opacity:.6}}
@keyframes ld-halo{50%{transform:scale(1.08);opacity:.75}}
@keyframes ld-glow{50%{box-shadow:0 0 0 8px #ffd84d22,0 10px 40px #8b45ffcc}}
@media (max-height:520px){.ld-kick{display:none}.ld-def{line-height:1.45}}
</style>
