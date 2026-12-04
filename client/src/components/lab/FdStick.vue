<template>
  <div class="fd-stick">
    <span class="fd-con"></span>
    <span class="fd-body" :style="{ background: dev.body }">
      <span class="fd-tag" :style="{ background: dev.tag }">{{ dev.label }}</span>
      <span v-if="dev.kind === 'hid'" class="fd-led"></span>
    </span>
  </div>
</template>

<script setup>
defineProps({ dev: { type: Object, required: true } });
</script>
