<template>
  <div class="vm">
    <LoginScreen v-if="lab.screen === 'login'" />
    <DesktopShell v-else-if="lab.screen === 'desktop'" />
    <div v-else-if="lab.power" :class="lab.power.cls">
      <template v-if="lab.power.off">
        <button class="pwr-on" title="Nyalakan" @click="lab.bootNow()" v-html="SM_ICO.power"></button>
        <small>Komputer mati. Tekan tombol power untuk menyalakan.</small>
      </template>
      <template v-else>
        <div v-if="lab.power.logo" class="pwr-logo" v-html="WINLOGO"></div>
        <div v-if="lab.power.spin" class="wspin"><i></i><i></i><i></i><i></i><i></i></div>
        <span v-if="lab.power.text">{{ lab.power.text }}</span>
      </template>
    </div>

    <!-- Popup peringatan ala antivirus (Windows Security). kind: bad | block -->
    <div v-if="lab.av" class="fd-av" :class="lab.av.kind">
      <div class="fd-av-h">
        <span class="fd-av-ic" v-html="lab.av.kind === 'bad' ? '!' : '&#10003;'"></span><b>Tensi Endpoint Protection</b>
        <button class="fd-av-x" title="Tutup" @click="lab.av = null">&times;</button>
      </div>
      <div class="fd-av-b"><h4>{{ lab.av.title }}</h4><p>{{ lab.av.text }}</p>
        <table><tbody><tr v-for="r in lab.av.rows" :key="r[0]"><td>{{ r[0] }}</td><td>{{ r[1] }}</td></tr></tbody></table>
      </div>
      <div class="fd-av-f"><button class="fd-av-ok" @click="openTensi">{{ lab.av.kind === "bad" ? "Buka Tensi" : "Lihat di Tensi" }}</button></div>
    </div>
  </div>
</template>

<script setup>
import { lab, openApp } from "@/lab/labStore.js";
import { SM_ICO, WINLOGO } from "@/lab/uiConst.js";
import LoginScreen from "./LoginScreen.vue";
import DesktopShell from "./DesktopShell.vue";

function openTensi() { lab.av = null; if (lab.screen === "desktop") openApp("tensi", "home"); }
</script>
