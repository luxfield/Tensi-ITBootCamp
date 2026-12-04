<template>
  <div ref="el" class="win" :class="{ lt: app.light, act: lab.active === app.id, max: w.max, 'np-win': app.customTitle }" :hidden="w.hidden"
    :style="{ left: w.x + 'px', top: w.y + 'px', width: app.w + 'px', height: app.h + 'px', zIndex: w.z, maxWidth: 'calc(100% - 20px)', maxHeight: 'calc(100% - 20px)' }"
    @pointerdown="focusWin(app.id)">
    <div class="wh" @pointerdown="drag" @dblclick="onDbl">
      <template v-if="app.customTitle"><span :id="'wt-' + app.id" class="t np-tabs"></span></template>
      <template v-else><span class="wico" :style="{ background: app.c }">{{ app.l }}</span><span class="t">{{ app.name }}</span></template>
      <div class="cap">
        <button class="mn" title="Minimize" @click="w.hidden = true" v-html="GLYPH.min"></button>
        <button class="mx" :title="w.max ? 'Restore Down' : 'Maximize'" @click="w.max = !w.max" v-html="w.max ? GLYPH.res : GLYPH.max"></button>
        <button class="cl" title="Close" @click="closeApp(app.id)" v-html="GLYPH.close"></button>
      </div>
    </div>
    <div class="wb"><component :is="app.component" :app-id="app.id" /></div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { lab, focusWin, closeApp } from "@/lab/labStore.js";
import { GLYPH } from "@/lab/uiConst.js";

const props = defineProps({ app: { type: Object, required: true } });
const el = ref(null);
const w = computed(() => lab.wins[props.app.id]);

function onDbl(e) { if (!e.target.closest(".cap")) w.value.max = !w.value.max; }

/* Geser jendela; k = skala layar laptop (layar virtual diperkecil dengan transform). */
function drag(e) {
  if (e.target.closest(".cap") || e.target.closest(".np-tx,.np-add") || w.value.max) return;
  const wins = el.value.parentElement, r = el.value.getBoundingClientRect(), p = wins.getBoundingClientRect();
  const dx = e.clientX - r.left, dy = e.clientY - r.top, k = p.width / wins.offsetWidth || 1;
  const mv = ev => { w.value.x = Math.max(0, (ev.clientX - p.left - dx) / k); w.value.y = Math.max(0, (ev.clientY - p.top - dy) / k); };
  const up = () => { document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); };
  document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
}
</script>
