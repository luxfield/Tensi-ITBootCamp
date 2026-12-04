<template>
  <!-- Kerangka aplikasi ThreatLens: bilah atas + halaman (kumpulkan bukti, laporan analisis, investigasi kasus). -->
  <div class="tl" :class="{ embed }">
    <SpaceBg v-if="!embed" />
    <TopBar :compact="embed" @open-ai="aiOpen = true" />
    <AiSettingsDialog v-model:open="aiOpen" />
    <RouterView v-if="store.st && store.meta" v-slot="{ Component, route }">
      <Transition name="pg" mode="out-in">
        <component :is="Component" :key="store.caseId + route.path" />
      </Transition>
    </RouterView>
    <main v-else class="page"><div class="loading"><i class="nx-spin"></i> Memuat kasus&#x2026;</div></main>
    <NotifyLayer />
  </div>
</template>

<script setup>
import "@/styles/theme.css";
import "@/styles/threatlens.css";
import { onMounted, ref } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import TopBar from "@/components/threatlens/TopBar.vue";
import AiSettingsDialog from "@/components/threatlens/AiSettingsDialog.vue";
import SpaceBg from "@/components/ui/SpaceBg.vue";
import NotifyLayer from "@/components/ui/NotifyLayer.vue";

const store = useCaseStore();
const aiOpen = ref(false);
const embed = new URLSearchParams(location.search).has("embed"); // dibuka di dalam desktop IR Lab

onMounted(() => store.init());
</script>
