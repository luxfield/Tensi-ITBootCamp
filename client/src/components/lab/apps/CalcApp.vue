<template>
  <!-- Kalkulator Windows (standar). Bisa dipakai dengan klik atau keyboard. -->
  <div class="calc" tabindex="0" @keydown="onKey">
    <div class="calc-ex">{{ expr }}</div>
    <div class="calc-v">{{ shown }}</div>
    <div class="calc-k">
      <button v-for="k in KEYS" :key="k" :class="{ op: /[÷×−+=]/.test(k), eq: k === '=' }" @click="press(k)">{{ k }}</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";

const KEYS = ["%", "CE", "C", "⌫", "1/x", "x²", "√x", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "±", "0", ",", "="];
const cur = ref("0"), acc = ref(null), op = ref(null), expr = ref(""), fresh = ref(true);
const num = () => parseFloat(cur.value.replace(",", "."));
const fmt = n => Number.isFinite(n) ? String(+n.toPrecision(12)).replace(".", ",") : "Cannot divide by zero";
const shown = computed(() => cur.value);
const calc = (a, b, o) => o === "+" ? a + b : o === "−" ? a - b : o === "×" ? a * b : o === "÷" ? a / b : b;

function press(k) {
  if (/^\d$/.test(k)) { cur.value = fresh.value || cur.value === "0" ? k : cur.value + k; fresh.value = false; return; }
  switch (k) {
    case ",": if (fresh.value) { cur.value = "0,"; fresh.value = false; } else if (!cur.value.includes(",")) cur.value += ","; return;
    case "C": cur.value = "0"; acc.value = null; op.value = null; expr.value = ""; fresh.value = true; return;
    case "CE": cur.value = "0"; fresh.value = true; return;
    case "⌫": if (!fresh.value) cur.value = cur.value.length > 1 ? cur.value.slice(0, -1) : "0"; return;
    case "±": cur.value = fmt(-num()); return;
    case "%": cur.value = fmt((acc.value ?? 0) * num() / 100); return;
    case "1/x": expr.value = "1/(" + cur.value + ")"; cur.value = fmt(1 / num()); fresh.value = true; return;
    case "x²": expr.value = "sqr(" + cur.value + ")"; cur.value = fmt(num() ** 2); fresh.value = true; return;
    case "√x": expr.value = "√(" + cur.value + ")"; cur.value = fmt(Math.sqrt(num())); fresh.value = true; return;
    case "=": if (op.value == null) return; expr.value = fmt(acc.value) + " " + op.value + " " + cur.value + " ="; cur.value = fmt(calc(acc.value, num(), op.value)); acc.value = null; op.value = null; fresh.value = true; return;
    default:
      if (op.value != null && !fresh.value) cur.value = fmt(calc(acc.value, num(), op.value));
      acc.value = num(); op.value = k; expr.value = cur.value + " " + k; fresh.value = true;
  }
}
const KEYMAP = { "/": "÷", "*": "×", "-": "−", "+": "+", Enter: "=", "=": "=", Backspace: "⌫", Escape: "C", ".": ",", ",": "," };
function onKey(e) { const k = /^\d$/.test(e.key) ? e.key : KEYMAP[e.key]; if (k) { e.preventDefault(); press(k); } }
</script>
