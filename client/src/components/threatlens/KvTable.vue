<template>
  <!-- Menampilkan objek hasil analisis sebagai tabel properti (rekursif). -->
  <table class="kv">
    <tbody>
      <tr v-for="[k, v] in rows" :key="k">
        <th>{{ label(k) }}</th>
        <td>
          <template v-if="isCode(k, v)"><pre class="code">{{ v }}</pre></template>
          <template v-else-if="Array.isArray(v) && v.length && typeof v[0] === 'object'">
            <div v-for="(item, i) in v" :key="i" class="kv-item"><KvTable :data="item" /></div>
          </template>
          <template v-else-if="Array.isArray(v)">
            <span v-if="!v.length" class="muted">—</span>
            <span v-for="(x, i) in v" :key="i" class="kv-pill">{{ x }}</span>
          </template>
          <template v-else-if="v && typeof v === 'object'"><KvTable :data="v" /></template>
          <template v-else-if="typeof v === 'boolean'">{{ v ? "ya" : "tidak" }}</template>
          <template v-else>{{ v === "" || v == null ? "—" : v }}</template>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<script setup>
import { computed } from "vue";

defineOptions({ name: "KvTable" });
const props = defineProps({ data: { type: Object, required: true } });
const rows = computed(() => Object.entries(props.data || {}));
const label = k => k.replace(/_/g, " ");
const isCode = (k, v) => typeof v === "string" && (/kode|cuplikan|javascript/i.test(k) || v.includes("\n"));
</script>
