<template>
  <!-- Cincin rasio deteksi: value/total, warna mengikuti tingkat bahaya. -->
  <div class="gauge-ring" :class="[tone, { sm: small }]" :title="title">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="52" class="track" />
      <circle cx="60" cy="60" r="52" class="val" :stroke-dasharray="dash" transform="rotate(-90 60 60)" />
    </svg>
    <div class="gauge-txt"><b>{{ value }}</b><span v-if="!small">/ {{ total }}</span></div>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  value: { type: Number, required: true },
  total: { type: Number, required: true },
  tone: { type: String, default: "" },      // malicious | suspicious | clean | unknown (opsional)
  small: Boolean,
  title: { type: String, default: "" }
});
const C = 2 * Math.PI * 52;
const dash = computed(() => `${props.total ? Math.max(props.value ? 6 : 0, (props.value / props.total) * C) : 0} ${C}`);
const tone = computed(() => props.tone || (props.value === 0 ? "clean" : props.value / Math.max(1, props.total) >= 0.3 ? "malicious" : "suspicious"));
</script>
