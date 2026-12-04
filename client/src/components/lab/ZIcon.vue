<template>
  <svg viewBox="0 0 16 16" aria-hidden="true" v-html="ZI[n]"></svg>
</template>

<script setup>
import { ZI } from "@/lab/uiConst.js";
defineProps({ n: { type: String, required: true } });
</script>
