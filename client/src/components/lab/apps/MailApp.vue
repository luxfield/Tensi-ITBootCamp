<template>
  <!-- Mail: tampilan meniru Zimbra Web Client (classic) -->
  <div class="zm" @click="menuOpen = false">
    <div class="z-top"><div class="z-logo">zimbra<small>webmail</small></div>
      <form class="z-search" @submit.prevent="search"><span class="z-sel">Mail <ZIcon n="caret" /></span><input v-model="qIn" placeholder="Search"><button title="Search" v-html="zic('search')"></button></form>
      <div class="z-user" title="soc.analyst@samudra-logistik.example">SOC Analyst <ZIcon n="caret" /></div>
    </div>
    <div class="z-apps">
      <span v-for="(t, i) in ['Mail', 'Contacts', 'Calendar', 'Tasks', 'Briefcase', 'Preferences']" :key="t" :class="{ on: !i }" :title="i ? NA : null" @click="i && toast(NA)">{{ t }}</span>
    </div>
    <div class="z-tool">
      <button class="z-b z-new" @click="toast('Mengirim email dinonaktifkan di workstation investigasi')"><ZIcon n="new" />New Message</button><i class="z-sep"></i>
      <button v-for="b in [['reply', 'Reply'], ['replyall', 'Reply to All'], ['fwd', 'Forward']]" :key="b[0]" class="z-b z-need" :disabled="!cur" @click="toast('Mengirim email dinonaktifkan di workstation investigasi')"><ZIcon :n="b[0]" />{{ b[1] }}</button><i class="z-sep"></i>
      <button v-for="b in [['del', 'Delete'], ['spam', 'Spam']]" :key="b[0]" class="z-b z-need" :disabled="!cur" @click="toast('Email ini barang bukti insiden - jangan dihapus')"><ZIcon :n="b[0]" />{{ b[1] }}</button><i class="z-sep"></i>
      <div class="z-actw">
        <button class="z-b z-need z-act" :disabled="!cur" @click.stop="menuOpen = !menuOpen">Actions <ZIcon n="caret" /></button>
        <div v-if="menuOpen" class="z-menu">
          <div @click="show('orig')">Show Original</div><div @click="markUnread">Mark as Unread</div><div class="dis">Print</div><div class="dis">Create Filter</div>
        </div>
      </div>
      <span class="z-cnt">{{ rows.length }} {{ rows.length === 1 ? "message" : "messages" }}</span>
    </div>
    <div class="z-main">
      <div class="z-side">
        <div class="z-sh"><ZIcon n="caret" />Folders<span class="z-gear" v-html="zic('gear')"></span></div>
        <div class="z-tree">
          <div v-for="fo in FOLD" :key="fo[0]" class="z-f" :class="{ on: folder === fo[0], ur: fo[0] === 'inbox' && unreadCount }" @click="folder = fo[0]; cur = null">
            <ZIcon :n="fo[0]" /><span>{{ fo[1] }}{{ fo[0] === "inbox" && unreadCount ? ` (${unreadCount})` : "" }}</span>
          </div>
        </div>
        <div class="z-sh"><ZIcon n="caretr" />Searches</div><div class="z-sh"><ZIcon n="caretr" />Tags</div><div class="z-sh"><ZIcon n="caretr" />Zimlets</div>
        <div class="z-cal"><div class="z-ch"><span>&lsaquo;</span>November 2026<span>&rsaquo;</span></div>
          <div class="z-cg"><span v-for="(d, i) in ['S', 'M', 'T', 'W', 'T', 'F', 'S']" :key="'w' + i" class="wd">{{ d }}</span><span v-for="i in firstDay" :key="'b' + i"></span><span v-for="d in 30" :key="d" :class="{ td: d === 23 }">{{ d }}</span></div>
        </div>
      </div>
      <div class="z-cont">
        <div class="z-lw">
          <div class="z-lh"><span class="c-f" v-html="zic('flag')"></span><span>From</span><span class="c-a" v-html="zic('clip')"></span><span>Subject</span><span class="c-d">Received<i class="z-sort">&#9660;</i></span></div>
          <div class="z-list">
            <div v-for="x in rows" :key="x.id" class="z-r" :class="{ ur: unread[x.id], on: cur === x }" @click="openMail(x)">
              <span class="c-f" v-html="zic('flag')"></span><span>{{ who(x.from).n }}</span><span class="c-a" v-html="x.att ? zic('clip') : ''"></span>
              <span class="c-s"><b>{{ x.subj }}</b><em> - {{ frag(x) }}</em></span><span class="c-d">{{ ampm(x.time) }}</span>
            </div>
            <div v-if="!rows.length" class="z-none">No results found.</div>
          </div>
        </div>
        <div class="z-read">
          <div v-if="!cur" class="z-empty">Klik pesan untuk membacanya.</div>
          <template v-else-if="mode === 'orig'">
            <div class="z-obar"><b>Show Original</b><span class="z-addr">{{ cur.subj }}</span><button class="z-b z-back" @click="show('msg')">&larr; Back to message</button></div>
            <pre class="z-raw"><template v-for="h in cur.hdr" :key="h[0]"><span :class="h[2]">{{ h[0] }}: {{ h[1] }}</span>
</template>To: {{ cur.to }}
Subject: {{ cur.subj }}
Date: {{ longDate(cur.time) }} +0700
MIME-Version: 1.0</pre>
          </template>
          <template v-else>
            <div class="z-rh">
              <div class="z-subj">{{ cur.subj }}</div>
              <div class="z-meta"><div class="z-av">{{ initials }}</div>
                <div class="z-who"><b>{{ who(cur.from).n }}</b> <span class="z-addr">&lt;{{ who(cur.from).a }}&gt;</span><div class="z-to">To: {{ cur.to }}</div></div>
                <div class="z-date">{{ longDate(cur.time) }}<a class="z-orig" @click="show('orig')">Show Original</a></div>
              </div>
              <div v-if="cur.att" class="z-atts"><div><ZIcon n="clip" /> 1 attachment</div>
                <div class="z-file"><span class="z-fi">W</span><a class="z-dl" @click="attWarn">{{ attName }}</a><span class="z-sz">(48 KB)</span><a class="z-dl" @click="attWarn">Download</a>|<a class="z-dl" @click="attWarn">Briefcase</a><span class="z-sz">{{ attNote }}</span></div>
              </div>
            </div>
            <div class="z-body"><template v-for="(p, i) in bodyParts" :key="i"><a v-if="p.url" class="z-link" :title="p.text" @click="toast('Tautan phishing - jangan dibuka. Catat domainnya sebagai IOC.')">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { markTask } from "@/lab/tasks.js";
import { computed, reactive, ref } from "vue";
import { MAILS } from "@/lab/labData.js";
import { zic } from "@/lab/uiConst.js";
import ZIcon from "../ZIcon.vue";
import { toast } from "@/lab/labStore.js";

const NA = "Tidak tersedia di workstation investigasi";
const FOLD = [["inbox", "Inbox"], ["drafts", "Drafts"], ["sent", "Sent"], ["junk", "Junk"], ["trash", "Trash"]];
const firstDay = new Date(Date.UTC(2026, 10, 1)).getUTCDay();

const unread = reactive({ 1: 1, 3: 1 });
const cur = ref(null), folder = ref("inbox"), q = ref(""), qIn = ref(""), mode = ref("msg"), menuOpen = ref(false);

const who = s => { const r = /^"?([^"<]*?)"?\s*<([^>]+)>/.exec(s); return r ? { n: r[1].trim(), a: r[2] } : { n: s, a: s }; };
const hm = t => t.split(" ").pop();
const ampm = t => { const p = hm(t).split(":").map(Number); return ((p[0] % 12) || 12) + ":" + String(p[1]).padStart(2, "0") + (p[0] < 12 ? " AM" : " PM"); };
const longDate = t => { const p = t.split(" "); return `${p[0]}, ${p[2]} ${p[1]}, ${p[3]} ${ampm(t)}`; };
const frag = x => x.body.replace(/\s+/g, " ").trim().slice(0, 110);
const sorted = MAILS.slice().sort((a, c) => hm(c.time).localeCompare(hm(a.time)));

const unreadCount = computed(() => Object.keys(unread).length);
const rows = computed(() => folder.value !== "inbox" ? [] : sorted.filter(x => !q.value || (x.subj + " " + x.from + " " + x.body).toLowerCase().includes(q.value)));
const initials = computed(() => who(cur.value.from).n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
const attName = computed(() => cur.value.att.split(" (")[0]);
const attNote = computed(() => cur.value.att.slice(attName.value.length).trim());
const bodyParts = computed(() => cur.value.body.split(/(https?:\/\/[^\s<]+)/g).map((text, i) => ({ text, url: i % 2 === 1 })));

function search() { q.value = qIn.value.trim().toLowerCase(); folder.value = "inbox"; cur.value = null; }
function openMail(x) { if (x.id === 1) markTask("mail"); cur.value = x; delete unread[x.id]; show("msg"); }
function show(m) {
  if (m === "orig" && cur.value?.id === 1) markTask("header");
  menuOpen.value = false; mode.value = m;
}
function markUnread() { unread[cur.value.id] = 1; show("msg"); }
const attWarn = () => toast("Lampiran sudah disalin ke C:\\IR\\evidence - analisis lewat PowerShell, jangan dibuka di Word");
</script>
