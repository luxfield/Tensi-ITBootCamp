<template>
  <section>
    <h3>Korelasi &amp; skor risiko</h3>
    <div>
      <p v-if="!r" class="muted">Jalankan Hermes Agent di langkah 3 untuk menghitung skor.</p>
      <template v-else>
        <div class="gauge">
          <div class="num" :style="{ color }">{{ r.score }}<small>/100</small></div>
          <div><b :style="{ color }">{{ r.level }}</b><br><small class="muted">Keyakinan bukti rata-rata {{ r.conf }}%</small></div>
        </div>
        <div class="bar"><i :style="{ width: r.score + '%', background: color }"></i></div>
        <p class="muted">Rumus: severity&#xD7;keyakinan tertinggi ({{ r.base }}) + bonus korelasi/sumber ({{ r.bonus }}).</p>
        <h4>IOC terkorelasi (&#x2265;2 sumber)</h4>
        <div v-for="c in r.corr" :key="c.ioc" class="chip suspicious"><b>{{ c.ioc }}</b> &#x2190; {{ c.sources.map(store.sourceTitle).join(", ") }}</div>
        <p v-if="!r.corr.length" class="muted">Tidak ada.</p>
        <h4>Tidak terdeteksi &#x2260; aman</h4>
        <div v-for="u in r.unknown" :key="u" class="chip unknown">{{ u }} &#x2014; perlu pengumpulan bukti tambahan</div>
        <p v-if="!r.unknown.length" class="muted">Tidak ada.</p>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";

const store = useCaseStore();
const r = computed(() => store.st.risk);
const color = computed(() => !r.value ? "" : r.value.score >= 80 ? "var(--crit)" : r.value.score >= 60 ? "var(--high)" : r.value.score >= 35 ? "var(--med)" : "var(--ok)");
</script>
