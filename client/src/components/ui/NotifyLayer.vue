<template>
  <!-- Bilah progres pemeriksaan + modal notifikasi berhasil/gagal. -->
  <Transition name="nxp">
    <div v-if="progress.on" class="nx-prog" role="status">
      <div class="nx-prog-h"><i class="nx-spin"></i><b>{{ progress.title }}</b><span>{{ progress.pct }}%</span></div>
      <div class="nx-bar"><i :style="{ width: progress.pct + '%' }"></i></div>
      <ol class="nx-steps">
        <li v-for="(s, i) in progress.steps" :key="s" :class="{ done: i < progress.at, now: i === progress.at }">{{ s }}</li>
      </ol>
    </div>
  </Transition>
  <div v-if="notice.open" class="nx-modal-wrap" @click.self="closeNotice" @keydown.esc="closeNotice">
    <div class="nx-modal" :class="notice.kind" role="alertdialog" aria-modal="true">
      <div class="nx-modal-ic">
        <svg v-if="notice.kind === 'ok'" viewBox="0 0 40 40"><path d="M10 21l7 7 13-15" /></svg>
        <svg v-else-if="notice.kind === 'fail'" viewBox="0 0 40 40"><path d="M12 12l16 16M28 12L12 28" /></svg>
        <svg v-else-if="notice.kind === 'warn'" viewBox="0 0 40 40"><path d="M20 9v14M20 30v1" /></svg>
        <svg v-else viewBox="0 0 40 40"><path d="M20 12v1M20 18v10" /></svg>
      </div>
      <h3>{{ notice.title }}</h3>
      <p>{{ notice.text }}</p>
      <div class="nx-modal-act">
        <button v-if="notice.action" class="nx-btn" @click="closeNotice(); notice.action.run()">{{ notice.action.label }}</button>
        <button ref="okBtn" class="nx-btn" :class="{ ghost: notice.action }" @click="closeNotice">{{ notice.kind === "fail" ? "Mengerti" : "Oke" }}</button>
      </div>
      <img src="/brand/mascot.png" alt="">
    </div>
  </div>
</template>

<script setup>
import { nextTick, ref, watch } from "vue";
import { notice, progress, closeNotice } from "@/lib/notify.js";

const okBtn = ref(null);
watch(() => notice.open, async o => { if (o) { await nextTick(); okBtn.value?.focus(); } });
</script>

<style>
.nxp-leave-active{transition:opacity .3s,transform .3s}.nxp-leave-to{opacity:0;transform:translate(-50%,-12px)}
</style>
