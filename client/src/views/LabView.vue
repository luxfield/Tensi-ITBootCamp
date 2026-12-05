<template>
  <!-- IR Lab: navbar atas, layar VM (atau laptop pada mode layar penuh), panel aktivitas, info & proses. -->
  <div id="scene" class="ar" :class="{ full: lab.full, tasks: tasks.open }">
    <header class="lnav">
      <a class="lnav-brand" href="/threatlens" title="Buka Adhyaksa ThreatLens">
        <img src="/brand/mascot.png" alt="" draggable="false">
        <span><i><b>Adhyaksa</b> <em>ThreatLens</em></i><small>IR Lab · Workstation SOC</small></span>
      </a>
      <nav class="lnav-items">
        <button class="ln" :class="{ on: tasks.open }" @click="tasks.open = !tasks.open">
          <svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17" /></svg>
          <span>Tugas</span><i class="ln-badge" :class="{ full: doneCount === TASKS.length }">{{ doneCount }}/{{ TASKS.length }}</i>
        </button>
        <button class="ln" :class="{ on: !lab.full && sb.tab === 'flow' }" @click="openTab('flow')">
          <svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2.5" /><circle cx="19" cy="6" r="2.5" /><circle cx="12" cy="18" r="2.5" /><path d="M7.5 6h9M6.5 8l4.3 8M17.5 8l-4.3 8" /></svg><span>Alur Ducky</span>
        </button>
        <button class="ln" :class="{ on: !lab.full && sb.tab === 'usb' }" @click="openTab('usb')">
          <svg viewBox="0 0 24 24"><path d="M12 2v15M8 6l4-4 4 4M7 12l-3 3v2M17 10l3 3v2" /><circle cx="12" cy="19" r="2.5" /></svg><span>Perangkat USB</span>
        </button>
        <button class="ln" :class="{ on: lab.full }" @click="setView(!lab.full)">
          <svg v-if="!lab.full" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          <svg v-else viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
          <span>{{ lab.full ? "Mode analisis" : "Layar penuh" }}</span>
        </button>
        <a class="ln tl" href="/threatlens">
          <svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg><span>ThreatLens</span>
        </a>
      </nav>
      <div class="lnav-r">
        <span class="lnav-timer" title="Lama sesi"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg>{{ elapsed }}</span>
        <span class="lnav-verdict" :class="verdict.cls">{{ verdict.label }}</span>
        <button class="ln sm" title="Kunci layar VM" @click="lockScreen"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="1.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg></button>
        <a class="ln sm" href="/" title="Keluar ke halaman awal"><svg viewBox="0 0 24 24"><path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9" /></svg></a>
      </div>
    </header>

    <section class="ar-center">
      <div class="ar-vm">
        <div class="lap" :class="{ on: lab.full }">
          <div class="lap-lid">
            <span class="lap-cam"></span>
            <div ref="screenEl" class="lp-screen"><div id="stage" ref="stageEl"><VmScreen v-if="store.st" /></div></div>
          </div>
          <div v-show="lab.full" class="lap-base">
            <span class="lap-pad"></span>
            <div class="lap-side">
              <span ref="lapPortEl" class="lap-port" :class="{ busy: !!usb.plugged, near: usb.near }" title="Port USB: seret flashdisk ke sini"></span>
              <div v-if="usb.plugged && lab.full" class="lap-plugged" :class="{ typing: usb.plugged.typing, dead: usb.plugged.state === 'blocked' }"
                :style="usb.ghost?.out ? { opacity: .25 } : null" title="Tarik keluar (atau klik) untuk mencabut"
                @pointerdown="startDrag($event, usb.plugged.dev, 'out')">
                <Usb3D :dev="usb.plugged.dev" />
              </div>
              <small>USB</small>
            </div>
          </div>
          <div v-show="lab.full" class="lap-shadow"></div>
        </div>
      </div>
      <ActivityPanel v-show="!lab.full" class="ar-bottom" />
    </section>

    <div v-show="!lab.full" class="ar-tools">
      <button class="tool" title="Salin IOC (domain & IP penyerang)" @click="copyIoc"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="1" /><path d="M16 8V4H4v13h4" /></svg></button>
      <button class="tool" title="Cabut perangkat & bersihkan hasil uji" @click="resetMonitor"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" /></svg></button>
      <span class="ar-sp"></span>
      <div class="ar-port" title="Port USB: seret flashdisk ke sini">
        <small>USB</small>
        <span id="usbPort" ref="portEl" :class="{ busy: !!usb.plugged, near: usb.near }"></span>
        <FdStick v-if="usb.plugged && !lab.full" :dev="usb.plugged.dev" class="fd-plugged"
          :class="{ typing: usb.plugged.typing, dead: usb.plugged.state === 'blocked' }"
          :style="usb.ghost?.out ? { opacity: .25 } : null" title="Tarik keluar (atau klik) untuk mencabut"
          @pointerdown="startDrag($event, usb.plugged.dev, 'out')" />
      </div>
    </div>

    <aside v-show="!lab.full" class="ar-right">
      <div class="ar-info">
        <div class="ar-os">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 1h6.5v6.5H1zM8.5 1H15v6.5H8.5zM1 8.5h6.5V15H1zM8.5 8.5H15V15H8.5z" /></svg>
          <b>Win11 64 bit</b><span>{{ osState }}</span>
        </div>
        <div class="ar-meta">
          <h2 :title="machine.name">{{ machine.name }} &middot; {{ store.st?.case.code }}</h2>
          <div><b>Host:</b> 10.20.1.15 &middot; {{ machine.acct }}</div>
          <div><b>Mulai:</b> 23.11.2026, {{ startAt }}</div>
          <div class="ar-tags"><span v-for="t in tags" :key="t">{{ t }}</span><span v-if="!tags.length" class="none">belum ada tag</span></div>
        </div>
      </div>
      <div class="ar-tracker">Tracker:
        <template v-if="trackers.length"><a v-for="(t, i) in trackers" :key="t" @click="openTab('threat')">{{ t }}{{ i < trackers.length - 1 ? "," : "" }}</a></template>
        <span v-else class="none">tidak ada</span>
      </div>
      <div class="ar-res">
        <div><span>CPU</span><b>{{ cpu }}%</b><i :style="{ width: cpu + '%' }" :class="{ hot: cpu > 60 }"></i></div>
        <div><span>RAM</span><b>{{ ram }}%</b><i :style="{ width: ram + '%' }"></i></div>
      </div>
      <ProcTree />
    </aside>

    <!-- Rak flashdisk 3D (mode layar penuh) -->
    <aside v-if="lab.full" class="shelf">
      <div class="shelf-h"><span class="nx-kicker">Meja uji</span><h3>Perangkat USB</h3><p>Seret flashdisk ke port USB di sisi kanan laptop, atau tekan <b>Colokkan</b>.</p></div>
      <div v-for="(dev, i) in DEVS" :key="dev.id" class="shelf-card" :class="{ on: isOn(dev), danger: dev.kind === 'hid' }" :style="{ '--d': i * 120 + 'ms' }">
        <div class="shelf-stage" :title="isOn(dev) ? 'Sedang tercolok' : 'Seret ke port USB'" @pointerdown="!isOn(dev) && startDrag($event, dev, 'in')">
          <Usb3D :dev="dev" spin :class="{ ghosted: isOn(dev) }" />
          <span class="shelf-floor"></span>
        </div>
        <b>{{ dev.name }}</b><small>{{ dev.sub }}</small>
        <div class="shelf-meta"><code>{{ dev.vid }}</code><span>{{ dev.cls }}</span></div>
        <button class="nx-btn sm" :class="isOn(dev) ? 'ghost' : dev.kind === 'hid' ? 'red' : ''" @click="isOn(dev) ? unplug() : plug(dev)">{{ isOn(dev) ? "Cabut" : "Colokkan" }}</button>
      </div>
      <Transition name="pg">
        <div v-if="usb.result" :key="usb.result.title" class="shelf-res" :class="usb.result.kind"><b>{{ usb.result.title }}</b><p>{{ usb.result.text }}</p></div>
      </Transition>
      <button class="nx-btn ghost sm" @click="resetMonitor">Cabut &amp; bersihkan hasil</button>
    </aside>

    <footer class="ar-status">
      <template v-if="last">
        <span class="ar-badge" :class="last.cls">{{ last.label }}</span>
        <a v-if="last.pid" @click="sb.sel = last.pid">[{{ last.pid }}] {{ last.proc }}</a>
        <span>{{ last.msg }}</span>
      </template>
      <span v-else class="none">Sesi berjalan normal. Buka menu <b>Tugas</b> di atas untuk melihat langkah investigasi.</span>
      <span class="ar-clock">{{ lab.clock }}</span>
    </footer>
  </div>

  <TaskDrawer />
  <VirusAlert @details="setView(false)" />
  <SafeAlert />
  <NotifyLayer />
  <div id="toast" :class="{ on: lab.toastOn }">{{ lab.toast }}</div>
  <Teleport to="body">
    <div v-if="usb.ghost && !usb.ghost.out" class="fd-ghost" :class="{ u3ghost: lab.full }" :style="{ left: usb.ghost.x + 'px', top: usb.ghost.y + 'px' }">
      <Usb3D v-if="lab.full" :dev="usb.ghost.dev" />
      <FdStick v-else :dev="usb.ghost.dev" />
    </div>
    <div v-else-if="usb.ghost" class="fd-ghost" :style="{ left: usb.ghost.x + 'px', top: usb.ghost.y + 'px' }"><FdStick :dev="usb.ghost.dev" /></div>
  </Teleport>
</template>

<script setup>
import "@/styles/theme.css";
import "@/styles/vm.css";
import "@/styles/usb.css";
import "@/styles/wazuh.css";
import "@/styles/sandbox.css";
import "@/styles/lab.css";
import "@/styles/tensi.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useCaseStore } from "@/stores/caseStore.js";
import { lab, machine, initLab, lockScreen, toast } from "@/lab/labStore.js";
import { copyText } from "@/lib/clipboard.js";
import { usb, DEVS, localPnp, setPortEl, startDrag, resetMonitor, plug, unplug } from "@/lab/usbSim.js";
import { sb, sbVerdict, sbTags } from "@/lab/sandbox.js";
import { tasks, TASKS, doneCount } from "@/lab/tasks.js";
import { labNow, DOM, IP } from "@/lab/labData.js";
import VmScreen from "@/components/lab/VmScreen.vue";
import FdStick from "@/components/lab/FdStick.vue";
import Usb3D from "@/components/lab/Usb3D.vue";
import ProcTree from "@/components/lab/ProcTree.vue";
import ActivityPanel from "@/components/lab/ActivityPanel.vue";
import TaskDrawer from "@/components/lab/TaskDrawer.vue";
import VirusAlert from "@/components/lab/VirusAlert.vue";
import SafeAlert from "@/components/lab/SafeAlert.vue";
import NotifyLayer from "@/components/ui/NotifyLayer.vue";

const store = useCaseStore();
initLab(store, localPnp);

const screenEl = ref(null), stageEl = ref(null), portEl = ref(null), lapPortEl = ref(null);
const FULL_KEY = "irlab_view_full", VIRT_W = 1280;
const verdict = computed(sbVerdict), tags = computed(sbTags);
const now = ref(Date.now());
const pad = n => String(n).padStart(2, "0");
const elapsed = computed(() => { const s = Math.floor((now.value - sb.t0) / 1000); return pad(Math.floor(s / 60)) + ":" + pad(s % 60); });
const startAt = (() => { const d = labNow(); return pad((d.getUTCHours() + 7) % 24) + ":" + pad(d.getUTCMinutes()); })();
const osState = computed(() => lab.screen === "desktop" ? "Berjalan" : lab.screen === "login" ? "Terkunci" : lab.power?.off ? "Mati" : "Restart");
const openTab = t => { sb.tab = t; if (lab.full) setView(false); };
const isOn = dev => usb.plugged?.dev.id === dev.id;

/* Tracker: keluarga ancaman yang dikenali dari temuan. */
const trackers = computed(() => {
  const t = new Set();
  sb.threats.forEach(x => {
    if (/RubberDucky|HID|Keystroke/i.test(x.name)) t.add("USB Rubber Ducky");
    if (/PowerShell/i.test(x.name)) t.add("PowerShell Downloader");
    if (/C2/i.test(x.name)) t.add("C2 Beacon");
  });
  return [...t];
});

/* Beban CPU/RAM simulasi: naik saat keyboard palsu mengetik atau malware berjalan. */
const jitter = ref(0);
const cpu = computed(() => {
  void jitter.value;
  if (usb.plugged?.typing) return 78 + Math.floor(Math.random() * 15);
  if (sb.procs.some(p => p.flag === "mal" && p.state === "run")) return 18 + Math.floor(Math.random() * 12);
  return 1 + Math.floor(Math.random() * 6);
});
const ram = computed(() => Math.min(92, 31 + sb.procs.filter(p => p.state === "run" && p.user !== "SYSTEM").length * 2));

/* Status bar: kejadian penting terakhir. */
const last = computed(() => {
  const t = sb.threats[0];
  if (t) return { cls: t.flag === "mal" ? "danger" : t.flag === "sus" ? "warning" : "info", label: t.flag === "mal" ? "Bahaya" : t.flag === "sus" ? "Peringatan" : "Info", pid: t.pid, proc: t.proc, msg: t.name + " — " + t.detail };
  const e = sb.events[0];
  return e ? { cls: e.lvl === "warn" ? "warning" : "info", label: e.lvl === "warn" ? "Peringatan" : "Info", msg: e.src + " " + e.id + ": " + e.msg } : null;
});

async function copyIoc() {
  toast((await copyText(DOM + "\n" + IP)) ? "IOC disalin: " + DOM + ", " + IP : "Tidak bisa menyalin ke clipboard.");
}

/* Layar VM: resolusi virtual tetap lalu diskalakan (seperti layar asli, tidak terpotong). */
function fitScreen() {
  const stage = stageEl.value, scr = screenEl.value; if (!stage) return;
  const w = scr.clientWidth, h = scr.clientHeight; if (!w || !h) return;
  const vw = Math.max(VIRT_W, w), k = w / vw;
  stage.style.width = vw + "px"; stage.style.height = Math.round(h / k) + "px"; stage.style.transform = k === 1 ? "" : "scale(" + k + ")";
}
function setView(f) {
  lab.full = f;
  try { localStorage.setItem(FULL_KEY, f ? "1" : "0"); } catch { /* abaikan */ }
  nextTick(() => { setPortEl(f ? lapPortEl.value : portEl.value); fitScreen(); });
}

function tick() { const d = labNow(); lab.clock = pad((d.getUTCHours() + 7) % 24) + ":" + pad(d.getUTCMinutes()) + " WIB"; }
let clockTimer, secTimer, ro;
onMounted(async () => {
  tick(); clockTimer = setInterval(tick, 10000);
  secTimer = setInterval(() => { now.value = Date.now(); jitter.value++; }, 1000);
  let full = false; try { full = localStorage.getItem(FULL_KEY) === "1"; } catch { /* abaikan */ }
  setView(full);
  ro = new ResizeObserver(fitScreen); ro.observe(screenEl.value);
  if (!store.st) await store.init();
});
onBeforeUnmount(() => { clearInterval(clockTimer); clearInterval(secTimer); ro?.disconnect(); });
</script>
