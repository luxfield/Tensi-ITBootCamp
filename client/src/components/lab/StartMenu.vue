<template>
  <!-- Start menu meniru Windows 11: search, Pinned, Recommended, akun + power -->
  <div class="start11 in" :class="{ searching: !!q.trim() }" @click.stop="onClick">
    <div class="s11-top">
      <label class="s11-search"><span v-html="SM_ICO.search"></span><input ref="inp" v-model="q" placeholder="Search for apps, settings, and documents" spellcheck="false" @keydown="onKey"></label>
      <template v-if="!q.trim()">
        <div class="s11-sec"><b>{{ showAll ? "All apps" : "Pinned" }}</b><button class="s11-pill" @click="showAll = !showAll">{{ showAll ? "Back" : "All" }} <span v-html="SM_ICO.chev"></span></button></div>
        <div class="s11-grid">
          <button v-for="a in (showAll ? allSorted : all.slice(0, 18))" :key="a.name" class="s11-app" @click="launch(a)">
            <span class="s11-ic" :style="{ background: a.c }" v-html="a.l"></span><span class="s11-nm">{{ a.name }}</span>
          </button>
        </div>
        <div v-if="!showAll" class="s11-sec rec"><b>Recommended</b><button class="s11-pill" @click="more = !more">{{ more ? "Less" : "More" }} <span v-html="SM_ICO.chev"></span></button></div>
        <div v-if="!showAll" class="s11-rec">
          <button v-for="r in (more ? SM_REC : SM_REC.slice(0, 4))" :key="r.name" class="s11-ri" @click="openRec(r)">
            <span class="s11-fi" v-html="SM_ICO[r.ico]"></span><span><b>{{ r.name }}</b><small>{{ r.sub }}</small></span>
          </button>
        </div>
      </template>
      <div v-else class="s11-res">
        <div v-if="hits.length" class="s11-sec"><b>Best match</b></div>
        <p v-else class="s11-none">No results for "{{ q.trim() }}"</p>
        <button v-for="(a, i) in hits" :key="a.name" class="s11-hit" :class="{ best: !i }" @click="launch(a)">
          <span class="s11-ic" :style="{ background: a.c }" v-html="a.l"></span><span class="s11-nm">{{ a.name }}</span>
          <small v-if="!i">App</small>
        </button>
      </div>
    </div>
    <div class="s11-bot">
      <button class="s11-user" @click="launch({ id: 'settings' })"><span class="s11-av" v-html="USER_SVG"></span>{{ machine.user }}</button>
      <div class="s11-pw">
        <button class="s11-pbtn" title="Power" @click="pm = !pm" v-html="SM_ICO.power"></button>
        <div v-if="pm" class="s11-pm">
          <button @click="power('lock')">Lock</button><button @click="power('out')">Sign out</button><hr>
          <button @click="power('sleep')">Sleep</button><button @click="power('off')">Shut down</button><button @click="power('restart')">Restart</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { lab, machine, toast, openApp, closeApp, lockScreen, powerCycle } from "@/lab/labStore.js";
import { APPS } from "@/lab/apps.js";
import { SM_ICO, SM_EXTRA, SM_REC, USER_SVG } from "@/lab/uiConst.js";

const showAll = ref(false), more = ref(false);
const q = ref(""), pm = ref(false), inp = ref(null);
const all = APPS.concat(SM_EXTRA);
const allSorted = all.slice().sort((a, b) => a.name.localeCompare(b.name));
const hits = computed(() => all.filter(a => a.name.toLowerCase().includes(q.value.trim().toLowerCase())));

const close = () => { lab.startOpen = false; };
function launch(a) { close(); openApp(a.id); }
function openRec(r) {
  close();
  if (r.app) return openApp(r.app);
  if (r.note != null) {
    Object.assign(lab.np, { name: r.name, text: r.note, saved: r.note });
    closeApp("notes"); setTimeout(() => openApp("notes"));
    return;
  }
  if (r.app === undefined && r.name.endsWith(".pdf")) { openApp("explorer"); toast("File PDF ada di Documents. Pratinjau tidak tersedia di workstation investigasi."); }
}
function power(p) {
  close();
  if (p === "lock" || p === "out") lockScreen();
  else if (p === "restart" || p === "off") powerCycle(p === "restart");
  else if (p === "sleep") { lockScreen(); toast("Sleep: layar dimatikan, kunci layar aktif"); }
}
function onKey(e) {
  if (e.key === "Enter" && hits.value.length) launch(hits.value[0]);
  else if (e.key === "Escape") close();
}
function onClick(e) { if (!e.target.closest(".s11-pw")) pm.value = false; }

onMounted(() => setTimeout(() => inp.value?.focus(), 30));
</script>
