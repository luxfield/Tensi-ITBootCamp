<template>
  <!-- Panel Tugas: muncul dari kanan. Daftar 13 tugas per fase + jawaban IOC. -->
  <Transition name="tk">
    <aside v-if="tasks.open" class="tk" aria-label="Tugas">
      <header class="tk-h">
        <div class="tk-ring" :style="{ '--p': pct }">
          <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="tr" /><circle cx="22" cy="22" r="19" class="tv" /></svg>
          <b>{{ doneCount }}<small>/{{ TASKS.length }}</small></b>
        </div>
        <div class="tk-ht">
          <span class="nx-kicker">Misi analis SOC</span>
          <h2>Tugas investigasi</h2>
          <small>{{ nextTask ? "Berikutnya: " + nextTask.title : "Semua tugas selesai. Jawab IOC di bawah!" }}</small>
        </div>
        <button class="tk-x" title="Tutup panel" @click="tasks.open = false">&times;</button>
      </header>

      <div class="tk-tabs">
        <button :class="{ on: view === 'list' }" @click="view = 'list'">Langkah kerja</button>
        <button :class="{ on: view === 'ioc' }" @click="view = 'ioc'">Jawab IOC <i>{{ iocScore }}/{{ IOCS.length }}</i></button>
      </div>

      <div class="tk-body">
        <template v-if="view === 'list'">
          <div class="tk-cred">
            <span class="tk-cred-ic">🔑</span>
            <div><b>Kredensial lab</b><small>Akun <code>SLN\soc.analyst</code> · password <code>Soc@2026!</code></small></div>
            <button class="tk-copy" @click="copy('Soc@2026!')">Salin</button>
          </div>

          <section v-for="(ph, pi) in PHASES" :key="ph.title" class="tk-ph" :style="{ '--d': pi * 70 + 'ms' }">
            <h3><span>{{ pi + 1 }}</span>{{ ph.title }}<em>{{ ph.tasks.filter(t => tasks.done[t.id]).length }}/{{ ph.tasks.length }}</em></h3>
            <article v-for="t in ph.tasks" :key="t.id" class="tk-t"
              :class="{ done: tasks.done[t.id], now: nextTask?.id === t.id, pop: tasks.justDone === t.id, open: openId === t.id }">
              <button class="tk-row" @click="openId = openId === t.id ? null : t.id">
                <span class="tk-chk"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
                <span class="tk-tt">{{ t.title }}<small v-if="tasks.done[t.id]">selesai {{ tasks.done[t.id] }}</small><small v-else-if="nextTask?.id === t.id" class="nowtag">kerjakan sekarang</small></span>
                <span class="tk-car">&#9662;</span>
              </button>
              <div class="tk-more">
                <div>
                  <p>{{ t.do }}</p>
                  <div v-if="t.cmd" class="tk-cmd"><code>{{ t.cmd }}</code><button class="tk-copy" @click="copy(t.cmd)">Salin</button></div>
                </div>
              </div>
            </article>
          </section>
          <button class="tk-reset" @click="reset">Ulangi semua tugas</button>
        </template>

        <template v-else>
          <p class="tk-intro">Isi indikator serangan (IOC) yang Anda temukan selama investigasi, lalu tekan <b>Periksa jawaban</b>.</p>
          <form class="tk-ioc" @submit.prevent="check">
            <label v-for="q in IOCS" :key="q.id" :class="state(q.id)">
              <span>{{ q.label }}<i v-if="state(q.id) === 'ok'">✓ benar</i><i v-else-if="state(q.id) === 'bad'">✗ belum tepat</i></span>
              <div v-if="q.choices" class="tk-choice">
                <button v-for="c in q.choices" :key="c" type="button" :class="{ on: tasks.answers[q.id] === c }" @click="answer(q.id, c)">{{ c }}</button>
              </div>
              <input v-else :value="tasks.answers[q.id] || ''" :placeholder="q.ph" spellcheck="false" autocomplete="off" @input="answer(q.id, $event.target.value)">
              <small v-if="q.hint">{{ q.hint }}</small>
            </label>
            <button class="nx-btn" :class="{ shake: shaking }">Periksa jawaban</button>
          </form>
          <div v-if="allOk" class="tk-win">
            <img src="/brand/mascot.png" alt="">
            <div><b>Semua IOC benar!</b><small>Lanjutkan ke ThreatLens untuk menghitung skor risiko dan mengambil keputusan.</small>
              <a class="nx-btn sm" href="/threatlens">Buka ThreatLens &rarr;</a></div>
          </div>
        </template>
      </div>
    </aside>
  </Transition>

  <!-- Toast tugas selesai -->
  <Transition name="tkt">
    <div v-if="tasks.justDone" :key="tasks.seq" class="tk-toast" @click="tasks.open = true">
      <span class="tk-toast-ic"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
      <div><small>Tugas selesai · {{ doneCount }}/{{ TASKS.length }}</small><b>{{ TASKS.find(t => t.id === tasks.justDone)?.title }}</b></div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { tasks, PHASES, TASKS, IOCS, doneCount, nextTask, iocScore, checkIocs, saveAnswers, resetTasks } from "@/lab/tasks.js";
import { toast } from "@/lab/labStore.js";
import { notify } from "@/lib/notify.js";
import { copyText } from "@/lib/clipboard.js";

const view = ref("list"), openId = ref(null), shaking = ref(false);
const pct = computed(() => Math.round((doneCount.value / TASKS.length) * 100));
const allOk = computed(() => IOCS.every(q => tasks.checked[q.id]));

// Buka otomatis petunjuk tugas yang sedang dikerjakan.
watch(() => tasks.open, o => { if (o && !openId.value) openId.value = nextTask.value?.id || null; });
watch(() => tasks.justDone, id => { if (id && openId.value === id) openId.value = nextTask.value?.id || null; });

function state(id) { return tasks.checked[id] === true ? "ok" : tasks.checked[id] === false ? "bad" : ""; }
function answer(id, v) { tasks.answers[id] = v; delete tasks.checked[id]; saveAnswers(); }
async function copy(t) {
  toast((await copyText(t)) ? "Disalin: " + t : "Tidak bisa menyalin ke clipboard.");
}
function check() {
  const ok = checkIocs();
  if (ok) notify("ok", "Investigasi berhasil!", "Kelima jawaban IOC benar. Saatnya merangkum bukti di ThreatLens dan memutuskan tindakan.", { label: "Buka ThreatLens", run: () => { location.href = "/threatlens"; } });
  else {
    shaking.value = false; requestAnimationFrame(() => { shaking.value = true; setTimeout(() => { shaking.value = false; }, 500); });
    notify("fail", "Masih ada yang belum tepat", iocScore.value + " dari " + IOCS.length + " jawaban benar. Periksa lagi kolom bertanda merah, petunjuknya ada di bawah setiap kolom.");
  }
}
function reset() { if (confirm("Hapus semua centang tugas dan jawaban IOC?")) { resetTasks(); openId.value = TASKS[0].id; } }
</script>
