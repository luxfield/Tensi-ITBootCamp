<template>
  <div class="desk" @click="lab.startOpen = false" @keydown.esc="lab.startOpen = false">
    <div ref="winsEl" class="wins">
      <WindowFrame v-for="a in openApps" :key="a.id + ':' + lab.wins[a.id].inst" :app="a" />
    </div>
    <div class="icons">
      <button v-for="a in pinned" :key="a.id" class="dicon" @click="openApp(a.id)">
        <div class="tile" :style="{ background: a.c }">{{ a.l }}</div>{{ a.name }}
      </button>
    </div>
    <div class="taskbar">
      <button class="tb tb-start" :class="{ on: lab.startOpen }" title="Start" @click.stop="lab.startOpen = !lab.startOpen" v-html="WINLOGO"></button>
      <button v-for="a in taskbar" :key="a.id" class="tb" :class="{ run: !!lab.wins[a.id] }" :title="a.name" @click="toggleApp(a.id)">
        <div class="tile" :style="{ background: a.c }">{{ a.l }}</div>
      </button>
      <div class="tray">{{ machine.acct }}<br>{{ lab.clock }} &middot; 23/11/2026</div>
    </div>
    <StartMenu v-if="lab.startOpen" />

    <!-- Efek dari uji BadUSB -->
    <div v-for="n in lab.notices" :key="n.id" class="fd-noti" :class="[n.kind, { out: n.out }]"><b>{{ n.title }}</b><span>{{ n.text }}</span></div>
    <div v-if="lab.run" class="fd-run">
      <div class="fd-run-h">Run</div>
      <p>Type the name of a program, folder, document, or Internet resource, and Windows will open it for you.</p>
      <label>Open: <input ref="runInp" :value="lab.run.text" readonly spellcheck="false"></label>
      <div class="fd-run-b"><button>OK</button><button>Cancel</button></div>
    </div>
    <div v-if="lab.flash" class="fd-flash">Windows PowerShell</div>
  </div>
</template>

<script setup>
import { computed, ref, watch, nextTick } from "vue";
import { lab, machine, openApp, toggleApp } from "@/lab/labStore.js";
import { APPS } from "@/lab/apps.js";
import { WINLOGO } from "@/lab/uiConst.js";
import WindowFrame from "./WindowFrame.vue";
import StartMenu from "./StartMenu.vue";

const winsEl = ref(null), runInp = ref(null);
const openApps = computed(() => APPS.filter(a => lab.wins[a.id]));
const pinned = APPS.filter(a => !a.startOnly);
const taskbar = computed(() => APPS.filter(a => !a.startOnly || lab.wins[a.id]));

// Kolom Run ikut bergulir ke akhir saat Ducky mengetik.
watch(() => lab.run?.text, async () => { await nextTick(); if (runInp.value) runInp.value.scrollLeft = runInp.value.scrollWidth; });
</script>
