<template>
  <dialog ref="dlg" @close="$emit('update:open', false)">
    <form method="dialog" @submit.prevent>
      <h3>Koneksi AI untuk Hermes</h3>
      <label>Penyedia
        <select v-model="f.provider" @change="applyPreset">
          <option value="none">&#x2014; Mesin aturan lokal &#x2014;</option>
          <option v-for="(p, k) in presets" :key="k" :value="k">{{ p.label }}</option>
        </select>
      </label>
      <label>Base URL <input v-model="f.baseUrl" placeholder="https://&#x2026;"></label>
      <label>Model <input v-model="f.model"></label>
      <label>API key <input v-model="f.apiKey" type="password" autocomplete="off" :placeholder="hasKey ? 'tersimpan di server (kosongkan = tidak diubah)' : 'disimpan di database server lokal'"></label>
      <label class="chk"><input v-model="f.enabled" type="checkbox"> Aktifkan LLM (nonaktif = mesin aturan lokal)</label>
      <p class="muted">Panggilan AI dilakukan oleh server (proxy), jadi API key tidak pernah dikirim balik ke browser. Gunakan key khusus lab dengan batas biaya; jangan untuk data nyata.</p>
      <p class="muted">{{ msg }}</p>
      <div class="row">
        <button type="button" class="nx-btn ghost" @click="test">Tes koneksi</button>
        <button type="button" class="nx-btn" @click="save">Simpan</button>
        <button type="button" class="nx-btn ghost" @click="dlg.close()">Tutup</button>
      </div>
    </form>
  </dialog>
</template>

<script setup>
import { reactive, ref, watch } from "vue";
import { api } from "@/lib/api.js";
import { aiState } from "./aiState.js";

const props = defineProps({ open: Boolean });
defineEmits(["update:open"]);

const dlg = ref(null), msg = ref(""), presets = ref({}), hasKey = ref(false);
const f = reactive({ provider: "none", baseUrl: "", model: "", apiKey: "", enabled: false });

watch(() => props.open, async o => {
  if (!o) return;
  const c = await api.get("/ai/config");
  presets.value = c.presets; hasKey.value = c.hasKey; msg.value = "";
  Object.assign(f, { provider: c.provider, baseUrl: c.baseUrl, model: c.model, apiKey: "", enabled: c.enabled });
  dlg.value.showModal();
});

function applyPreset() {
  const p = presets.value[f.provider];
  if (p) { f.baseUrl = p.baseUrl; f.model = p.model; }
}

async function test() {
  msg.value = "Menguji…";
  try { const r = await api.post("/ai/test", { ...f }); msg.value = "✔ Terhubung. Balasan: " + r.reply; }
  catch (e) { msg.value = "✖ " + e.message + " (cek key, model, URL)"; }
}

async function save() {
  try {
    const c = await api.put("/ai/config", { ...f });
    aiState.changed(c);
    dlg.value.close();
  } catch (e) { msg.value = "✖ " + e.message; }
}
</script>
