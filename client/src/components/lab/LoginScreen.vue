<template>
  <div class="login win" :class="{ denied: flash }">
    <div class="avatar" :class="{ sad: lab.loginFails }" v-html="USER_SVG"></div>
    <h2>{{ machine.user }}</h2>
    <div class="sub">{{ machine.acct }}</div>
    <form ref="formEl" class="pw" :class="{ shake }" @submit.prevent="submit">
      <input ref="inp" v-model="pw" :type="reveal ? 'text' : 'password'" placeholder="Password" autocomplete="off">
      <button type="button" class="pw-eye" :title="reveal ? 'Sembunyikan' : 'Tampilkan password'" @click="reveal = !reveal">{{ reveal ? "◉" : "◎" }}</button>
      <button>&rarr;</button>
    </form>
    <Transition name="lgerr">
      <div v-if="err" :key="lab.loginFails" class="lg-alert">
        <span class="lg-ic">!</span>
        <div><b>Password salah</b><small>{{ err }}</small></div>
      </div>
    </Transition>
    <div class="lg-hint">Lupa password? Lihat <b>Kredensial lab</b> di menu <b>Tugas</b> pada navbar.</div>
    <div class="sub" style="font-size:12px;opacity:.7">{{ machine.name }}</div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref, watch } from "vue";
import { lab, machine, signIn } from "@/lab/labStore.js";
import { USER_SVG } from "@/lab/uiConst.js";

const pw = ref(""), err = ref(""), shake = ref(false), flash = ref(false), reveal = ref(false), inp = ref(null), formEl = ref(null);

async function submit() {
  if (pw.value === machine.pass) { err.value = ""; signIn(); return; }
  lab.loginFails++;
  err.value = lab.loginFails >= 3
    ? "Sudah " + lab.loginFails + " kali salah. Petunjuk: Soc@2026! (huruf S kapital, diakhiri tanda seru)."
    : "Percobaan ke-" + lab.loginFails + ". Periksa huruf besar/kecil lalu coba lagi.";
  shake.value = false; flash.value = false; await nextTick(); void formEl.value?.offsetWidth;
  shake.value = true; flash.value = true;
  setTimeout(() => { flash.value = false; }, 700);
  inp.value?.select();
}

// Ketikan Rubber Ducky saat layar terkunci masuk ke kolom password.
watch(() => lab.login.inject, v => { if (v != null) pw.value = v; });
watch(() => lab.login.submitTick, () => { submit(); lab.login.inject = null; });

onMounted(() => setTimeout(() => inp.value?.focus(), 50));
</script>
