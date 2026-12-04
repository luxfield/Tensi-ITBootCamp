<template>
  <!-- Latar luar angkasa: bintang, planet, bintang jatuh, grid horizon. Murni dekorasi. -->
  <div class="sp-bg" aria-hidden="true">
    <div class="sp-stars"></div>
    <i class="sp-planet a"></i><i class="sp-planet b"></i><i class="sp-planet c"></i>
    <div><i class="sp-shoot"></i><i class="sp-shoot"></i><i class="sp-shoot"></i><i class="sp-shoot"></i></div>
    <div v-if="grid" class="sp-grid"></div>
  </div>
</template>

<script setup>
defineProps({ grid: Boolean });
</script>
