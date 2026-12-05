<template>
  <div class="pt-h"><b>Perangkat USB</b><small>uji BadUSB</small></div>
  <p class="muted">Seret flashdisk ke port <b>USB</b> di strip alat (kanan layar VM) (atau klik Colokkan). Klik flashdisk yang tercolok untuk mencabut.</p>
  <div id="fdTray">
    <div v-for="dev in DEVS" :key="dev.id" class="fd-card" :class="{ on: isOn(dev) }">
      <FdStick :dev="dev" :class="{ ghosted: isOn(dev) }" :title="isOn(dev) ? 'Sedang tercolok' : 'Seret ke port USB'"
        @pointerdown="!isOn(dev) && startDrag($event, dev, 'in')" />
      <div class="fd-info"><b>{{ dev.name }}</b><small>{{ dev.sub }}</small>
        <button class="fd-btn" @click="isOn(dev) ? unplug() : plug(dev)">{{ isOn(dev) ? "Cabut" : "Colokkan" }}</button>
      </div>
    </div>
  </div>
  <div v-if="usb.result" class="fd-res" :class="usb.result.kind"><b>{{ usb.result.title }}</b><p>{{ usb.result.text }}</p></div>
  <button class="fd-btn" @click="resetMonitor">Cabut &amp; bersihkan hasil</button>
  <details><summary>Apa itu USB Rubber Ducky?</summary>
    <p>Perangkat yang tampak seperti flashdisk, tetapi dikenali komputer sebagai <b>keyboard</b>. Begitu dicolok, ia mengetik perintah yang sudah diprogram (DuckyScript) dengan kecepatan ratusan sampai ribuan huruf per detik. Antivirus biasa tidak memeriksa ketikan, dan Windows langsung percaya pada keyboard.</p>
    <p>Cara mencegahnya (atur di Tensi, tab Kontrol USB):</p>
    <ul><li>Hanya izinkan USB yang terdaftar</li><li>Matikan keyboard yang mengetik terlalu cepat</li><li>Blokir PowerShell tersembunyi</li><li>Kunci layar dan jangan colok flashdisk temuan</li></ul>
  </details>
</template>

<script setup>
import { DEVS, usb, plug, unplug, resetMonitor, startDrag } from "@/lab/usbSim.js";
import FdStick from "./FdStick.vue";

// bandingkan id: usb.plugged.dev adalah proxy reaktif, bukan objek DEVS aslinya
const isOn = dev => usb.plugged?.dev.id === dev.id;
</script>
