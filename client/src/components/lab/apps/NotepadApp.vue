<template>
  <!-- Tab di title bar jendela (meniru Notepad Windows 11) -->
  <Teleport defer :to="'#wt-' + appId">
    <span class="np-tab" :class="{ dirty: np.text !== np.saved }"><span v-html="NP_ICO"></span><span class="np-name">{{ np.name }}</span><i class="np-dot"></i>
      <button class="np-tx" title="Close tab" @pointerdown.stop @click.stop="act('close')" v-html="GLYPH.close"></button></span>
    <button class="np-add" title="Add new tab" @pointerdown.stop @click.stop="act('new')">+</button>
  </Teleport>

  <div class="np" :class="{ dark: np.dark }" @keydown="onKey" @pointerdown="onPointer">
    <div class="np-menu">
      <button v-for="m in ['file', 'edit', 'view']" :key="m" :class="{ on: open === m }" @click.stop="showDd(m, $event)" @mouseenter="open && open !== m && showDd(m, $event)">{{ m[0].toUpperCase() + m.slice(1) }}</button>
      <span class="np-sp"></span>
      <button class="np-set" :title="np.dark ? 'Tema terang' : 'Tema gelap'" @click="np.dark = !np.dark"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="currentColor" stroke-linecap="round"/></svg></button>
    </div>
    <div class="np-find" :hidden="!findOpen">
      <input ref="fiEl" v-model="fi" placeholder="Find" spellcheck="false" @keydown="onFindKey">
      <button title="Find previous" @click="find(true)">&#8593;</button><button title="Find next" @click="find(false)">&#8595;</button><button title="Close" @click="closeFind">&times;</button>
    </div>
    <div class="np-dd" :hidden="!open" :style="{ left: ddLeft + 'px' }">
      <template v-for="(it, i) in open ? NP_MENU[open] : []" :key="i">
        <hr v-if="it === '-'">
        <div v-else class="np-it" :class="{ na: NP_NA[it[0]] }" @click="act(it[0])"><i>{{ it[3] && np[it[3]] ? "\u2713" : "" }}</i><span>{{ it[1] }}</span><kbd>{{ it[2] }}</kbd></div>
      </template>
    </div>
    <textarea ref="ta" class="np-ta" :class="{ nowrap: !np.wrap }" :style="{ fontSize: (14.7 * np.zoom / 100) + 'px', fontFamily: FONTS[np.font] }" spellcheck="false" autocomplete="off"
      @input="upd" @keyup="upd" @click="upd" @select="upd" @pointerup="upd" @wheel="onWheel"></textarea>
    <div class="np-sb" :hidden="!np.sb"><span class="np-pos">{{ pos }}</span><span class="np-cnt">{{ cnt }}</span><span class="np-zm">{{ np.zoom }}%</span><span>Windows (CRLF)</span><span>UTF-8</span></div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, ref } from "vue";
import { lab, machine, toast, closeApp } from "@/lab/labStore.js";
import { labNow } from "@/lab/labData.js";
import { NP_ICO, NP_MENU, NP_NA, GLYPH } from "@/lab/uiConst.js";

defineProps({ appId: { type: String, default: "notes" } });
const FONTS = ["Consolas, monospace", "\"Segoe UI\", sans-serif", "\"Courier New\", monospace", "Georgia, serif"];
const np = lab.np;
const ta = ref(null), fiEl = ref(null), open = ref(null), ddLeft = ref(0), findOpen = ref(false), fi = ref("");
const pos = ref(""), cnt = ref("");

function upd() {
  const t = ta.value; np.text = t.value;
  const pre = t.value.slice(0, t.selectionStart).split("\n");
  pos.value = "Ln " + pre.length + ", Col " + (pre[pre.length - 1].length + 1);
  const sel = t.selectionEnd - t.selectionStart, n = t.value.length;
  cnt.value = (sel ? sel + " of " : "") + n + " character" + (n === 1 ? "" : "s");
}
const ins = s => { ta.value.setRangeText(s, ta.value.selectionStart, ta.value.selectionEnd, "end"); upd(); };

function save(as) {
  if (as || np.name === "Untitled") {
    const n = prompt("Save as - File name:", np.name === "Untitled" ? "catatan-ir.txt" : np.name); if (!n) return false;
    np.name = /\.\w+$/.test(n) ? n : n + ".txt";
  }
  np.saved = ta.value.value; np.files[np.name] = np.saved; upd();
  toast("Tersimpan: C:\\Users\\" + machine.acct.split("\\").pop() + "\\Documents\\" + np.name);
  return true;
}
function find(back) {
  const q = fi.value; if (!q) return; np.q = q;
  const t = ta.value, s = t.value.toLowerCase(), k = q.toLowerCase();
  let i = back ? s.lastIndexOf(k, t.selectionStart - 1) : s.indexOf(k, t.selectionEnd);
  if (i < 0) i = back ? s.lastIndexOf(k) : s.indexOf(k);
  if (i < 0) { toast('Cannot find "' + q + '"'); return; }
  t.focus(); t.setSelectionRange(i, i + q.length); upd();
}
function closeFind() { findOpen.value = false; ta.value.focus(); }

function act(k) {
  closeDd();
  const t = ta.value; t.focus();
  switch (k) {
    case "newwin": toast("Notepad membuka jendela baru sebagai tab baru"); return act("new");
    case "open": {
      const names = Object.keys(np.files);
      const n = prompt("Open - pilih file (ketik namanya):\n\n" + names.join("\n"), names[0] || ""); if (!n) return;
      if (!(n in np.files)) { toast("File tidak ditemukan: " + n); return; }
      if (t.value !== np.saved && confirm("Simpan perubahan pada " + np.name + "?") && !save(false)) return;
      np.name = n; np.saved = np.files[n]; t.value = np.saved; upd(); return;
    }
    case "saveall": save(false); return;
    case "setup": toast("Page setup: A4 · Portrait · margin 20 mm · header &f · footer Page &p"); return;
    case "print": toast("Dicetak ke \\\\SLN-PRN-02: " + np.name + " (simulasi)"); return;
    case "replace": {
      const a = prompt("Replace - Find what:", t.value.slice(t.selectionStart, t.selectionEnd) || np.q); if (!a) return;
      const b = prompt("Replace with:", ""); if (b == null) return;
      const n = t.value.split(a).length - 1; if (!n) { toast('Cannot find "' + a + '"'); return; }
      t.select(); ins(t.value.split(a).join(b)); toast(n + " teks diganti"); return;
    }
    case "goto": {
      const lines = t.value.split("\n"), n = parseInt(prompt("Go to line (1 - " + lines.length + "):", "1"), 10);
      if (!n || n < 1 || n > lines.length) { toast("Nomor baris di luar jangkauan"); return; }
      const at = lines.slice(0, n - 1).reduce((s, l) => s + l.length + 1, 0); t.setSelectionRange(at, at); upd(); return;
    }
    case "font": np.font = (np.font + 1) % FONTS.length; toast("Font: " + FONTS[np.font].split(",")[0].replace(/"/g, "")); break;
    case "new": case "close":
      // Seperti Notepad asli: tawarkan simpan bila ada perubahan (OK = Save, Cancel = Don't save)
      if (t.value !== np.saved && confirm("Do you want to save changes to " + np.name + "?\n\nOK = Save, Cancel = Don't save") && !save(false)) return;
      np.name = "Untitled"; np.saved = ""; t.value = ""; upd(); return;
    case "closewin": case "exit": closeApp("notes"); return;
    case "save": save(false); return;
    case "saveas": save(true); return;
    case "undo": document.execCommand("undo"); upd(); return;
    case "cut": case "copy": document.execCommand(k); upd(); return;
    case "paste": if (navigator.clipboard?.readText) navigator.clipboard.readText().then(ins, () => toast("Tekan Ctrl+V untuk menempel")); else toast("Tekan Ctrl+V untuk menempel"); return;
    case "del": t.setRangeText("", t.selectionStart, t.selectionEnd === t.selectionStart ? t.selectionEnd + 1 : t.selectionEnd, "start"); upd(); return;
    case "find": findOpen.value = true; fi.value = t.value.slice(t.selectionStart, t.selectionEnd) || np.q; nextTick(() => { fiEl.value.focus(); fiEl.value.select(); }); return;
    case "findnext": case "findprev": if (!fi.value) fi.value = np.q; if (!fi.value) return act("find"); find(k === "findprev"); return;
    case "all": t.select(); upd(); return;
    case "time": { const x = new Date(labNow().getTime() + 7 * 3600e3), p = n => String(n).padStart(2, "0");
      ins(p(x.getUTCHours()) + "." + p(x.getUTCMinutes()) + " " + p(x.getUTCDate()) + "/" + p(x.getUTCMonth() + 1) + "/" + x.getUTCFullYear()); return; }
    case "zin": np.zoom = Math.min(500, np.zoom + 10); break;
    case "zout": np.zoom = Math.max(10, np.zoom - 10); break;
    case "z0": np.zoom = 100; break;
    case "sb": np.sb = !np.sb; break;
    case "wrap": np.wrap = !np.wrap; break;
  }
  upd();
}

// Menu dropdown File / Edit / View
function closeDd() { open.value = null; }
function showDd(m, e) {
  if (open.value === m && e.type === "click") return closeDd();
  open.value = m; ddLeft.value = e.currentTarget.offsetLeft;
}
function onPointer(e) { if (!e.target.closest(".np-dd,.np-menu")) closeDd(); }

// Shortcut keyboard
const KEYS = { n: "new", s: "save", w: "close", f: "find", h: "replace", g: "goto", p: "print", o: "open", "=": "zin", "+": "zin", "-": "zout", "0": "z0" };
function onKey(e) {
  const key = e.key.toLowerCase();
  if (e.key === "F5") { e.preventDefault(); return act("time"); }
  if (e.key === "F3") { e.preventDefault(); return act(e.shiftKey ? "findprev" : "findnext"); }
  if (e.key === "Escape") return closeDd();
  if (!(e.ctrlKey || e.metaKey) || !KEYS[key]) return;
  e.preventDefault(); e.stopPropagation();
  act(e.shiftKey && key === "s" ? "saveas" : e.shiftKey && key === "w" ? "closewin" : KEYS[key]);
}
function onFindKey(e) {
  if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); find(e.shiftKey); }
  else if (e.key === "Escape") { e.stopPropagation(); closeFind(); }
}
function onWheel(e) { if (!e.ctrlKey) return; e.preventDefault(); act(e.deltaY < 0 ? "zin" : "zout"); }

onMounted(() => { ta.value.value = np.text; upd(); setTimeout(() => ta.value?.focus(), 30); });
</script>
