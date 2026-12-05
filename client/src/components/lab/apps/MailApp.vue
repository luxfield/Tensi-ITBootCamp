<template>
  <!-- Mail: tampilan meniru Zimbra Web Client (classic). Semua tab (Mail, Contacts, Calendar, Tasks, Briefcase, Preferences) berfungsi. -->
  <div class="zm" @click="menuOpen = false">
    <div class="z-top"><div class="z-logo">zimbra<small>webmail</small></div>
      <form class="z-search" @submit.prevent="search"><span class="z-sel">{{ app }} <ZIcon n="caret" /></span><input v-model="qIn" placeholder="Search"><button title="Search" v-html="zic('search')"></button></form>
      <div class="z-user" title="soc.analyst@samudra-logistik.example">SOC Analyst <ZIcon n="caret" /></div>
    </div>
    <div class="z-apps">
      <span v-for="t in APPS" :key="t" :class="{ on: app === t }" @click="setApp(t)">{{ t }}</span>
    </div>

    <!-- ================= MAIL ================= -->
    <template v-if="app === 'Mail'">
      <div class="z-tool">
        <button class="z-b z-new" @click="compose()"><ZIcon n="new" />New Message</button><i class="z-sep"></i>
        <button class="z-b z-need" :disabled="!cur" @click="compose('reply')"><ZIcon n="reply" />Reply</button>
        <button class="z-b z-need" :disabled="!cur" @click="compose('replyall')"><ZIcon n="replyall" />Reply to All</button>
        <button class="z-b z-need" :disabled="!cur" @click="compose('fwd')"><ZIcon n="fwd" />Forward</button><i class="z-sep"></i>
        <button class="z-b z-need" :disabled="!cur" @click="move(folder === 'trash' ? 'inbox' : 'trash')"><ZIcon n="del" />{{ folder === "trash" ? "Restore" : "Delete" }}</button>
        <button class="z-b z-need" :disabled="!cur" @click="move(folder === 'junk' ? 'inbox' : 'junk')"><ZIcon n="spam" />{{ folder === "junk" ? "Not Spam" : "Spam" }}</button><i class="z-sep"></i>
        <div class="z-actw">
          <button class="z-b z-need z-act" :disabled="!cur" @click.stop="menuOpen = !menuOpen">Actions <ZIcon n="caret" /></button>
          <div v-if="menuOpen" class="z-menu">
            <div @click="show('orig')">Show Original</div><div @click="markUnread">Mark as Unread</div>
            <div @click="reportPhish">Report Phishing ke SOC</div><div @click="printMail">Print</div>
          </div>
        </div>
        <span class="z-cnt">{{ rows.length }} {{ rows.length === 1 ? "message" : "messages" }}</span>
      </div>
      <div class="z-main">
        <div class="z-side">
          <div class="z-sh"><ZIcon n="caret" />Folders<span class="z-gear" title="Preferences" @click="setApp('Preferences')" v-html="zic('gear')"></span></div>
          <div class="z-tree">
            <div v-for="fo in FOLD" :key="fo[0]" class="z-f" :class="{ on: folder === fo[0], ur: fo[0] === 'inbox' && unreadCount }" @click="openFolder(fo[0])">
              <ZIcon :n="fo[0]" /><span>{{ fo[1] }}{{ fo[0] === "inbox" && unreadCount ? ` (${unreadCount})` : count(fo[0]) && fo[0] !== "inbox" ? ` [${count(fo[0])}]` : "" }}</span>
            </div>
          </div>
          <div class="z-sh"><ZIcon n="caretr" />Searches</div>
          <div class="z-f" @click="quick('phishing')"><ZIcon n="search" /><span>Email mencurigakan</span></div>
          <div class="z-f" @click="quick('attachment')"><ZIcon n="clip" /><span>Ada lampiran</span></div>
          <div class="z-cal"><div class="z-ch"><span>&lsaquo;</span>November 2026<span>&rsaquo;</span></div>
            <div class="z-cg"><span v-for="(d, i) in WD" :key="'w' + i" class="wd">{{ d }}</span><span v-for="i in firstDay" :key="'b' + i"></span>
              <span v-for="d in 30" :key="d" :class="{ td: d === 23, ev: hasAppt(d) }" @click="setApp('Calendar')">{{ d }}</span></div>
          </div>
        </div>
        <div class="z-cont" :class="{ side: zm.prefs.pane === 'right' }">
          <div class="z-lw">
            <div class="z-lh"><span class="c-f" v-html="zic('flag')"></span><span>{{ folder === "sent" || folder === "drafts" ? "To" : "From" }}</span><span class="c-a" v-html="zic('clip')"></span><span>Subject</span><span class="c-d">Received<i class="z-sort">&#9660;</i></span></div>
            <div class="z-list">
              <div v-for="x in rows" :key="x.id" class="z-r" :class="{ ur: zm.unread[x.id], on: cur === x }" @click="openMail(x)">
                <span class="c-f" v-html="zic('flag')"></span><span>{{ folder === "sent" || folder === "drafts" ? x.to : who(x.from).n }}</span><span class="c-a" v-html="x.att ? zic('clip') : ''"></span>
                <span class="c-s"><b>{{ x.subj }}</b><em v-if="zm.prefs.preview"> - {{ frag(x) }}</em></span><span class="c-d">{{ ampm(x.time) }}</span>
              </div>
              <div v-if="!rows.length" class="z-none">{{ q ? "No results found." : "Folder ini kosong." }}</div>
            </div>
          </div>
          <div class="z-read">
            <!-- Tulis pesan -->
            <form v-if="draft" class="z-comp" @submit.prevent="send(false)">
              <div class="z-comp-bar"><button class="z-b z-new" type="submit">Send</button><button class="z-b" type="button" @click="send(true)">Save Draft</button><button class="z-b" type="button" @click="draft = null">Cancel</button></div>
              <label>To: <input v-model="draft.to" list="z-contacts" required></label>
              <datalist id="z-contacts"><option v-for="c in zm.contacts" :key="c.e" :value="c.e">{{ c.n }}</option></datalist>
              <label>Subject: <input v-model="draft.subj"></label>
              <p v-if="extWarn" class="z-warn">⚠ Penerima berada di luar organisasi ({{ draft.to }}). Jangan membalas pengirim phishing.</p>
              <textarea v-model="draft.body" spellcheck="false"></textarea>
            </form>
            <div v-else-if="!cur" class="z-empty">Klik pesan untuk membacanya.</div>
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
                  <div class="z-date">{{ longDate(cur.time) }}<a v-if="cur.hdr.length" class="z-orig" @click="show('orig')">Show Original</a></div>
                </div>
                <div v-if="cur.att" class="z-atts"><div><ZIcon n="clip" /> 1 attachment</div>
                  <div class="z-file"><span class="z-fi">W</span><a class="z-dl" @click="attWarn">{{ attName }}</a><span class="z-sz">(48 KB)</span><a class="z-dl" @click="attWarn">Download</a>|<a class="z-dl" @click="setApp('Briefcase')">Briefcase</a><span class="z-sz">{{ attNote }}</span></div>
                </div>
                <div v-if="cur.id === 1 && zm.prefs.warnExt" class="z-warn">⚠ Email ini gagal SPF/DMARC dan berasal dari luar organisasi. Kemungkinan phishing.</div>
              </div>
              <div class="z-body"><template v-for="(p, i) in bodyParts" :key="i"><a v-if="p.url" class="z-link" :title="p.text" @click="toast('Ini tautan phishing, jangan dibuka. Catat nama domainnya untuk kuis temuan.')">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></div>
            </template>
          </div>
        </div>
      </div>
    </template>

    <!-- ================= CONTACTS ================= -->
    <div v-else-if="app === 'Contacts'" class="z-main">
      <div class="z-side"><div class="z-sh"><ZIcon n="caret" />Address Books</div><div class="z-f on"><span>Contacts ({{ zm.contacts.length }})</span></div><div class="z-f" @click="toast('Global Address List: ' + zm.contacts.length + ' entri')"><span>Global Address List</span></div></div>
      <div class="z-pane">
        <div class="z-tool"><button class="z-b z-new" @click="addContact">+ New Contact</button><span class="z-cnt">{{ contacts.length }} contacts</span></div>
        <div class="z-split">
          <div class="z-clist"><div v-for="c in contacts" :key="c.e" class="z-crow" :class="{ on: contact === c, bad: c.bad }" @click="contact = c"><div class="z-av sm">{{ ini(c.n) }}</div><div><b>{{ c.n }}</b><small>{{ c.e }}</small></div></div></div>
          <div v-if="contact" class="z-card"><div class="z-av lg" :class="{ bad: contact.bad }">{{ ini(contact.n) }}</div><h3>{{ contact.n }}</h3><p>{{ contact.t }}</p>
            <table><tbody><tr><td>Email</td><td>{{ contact.e }}</td></tr><tr><td>Telepon</td><td>{{ contact.p }}</td></tr></tbody></table>
            <button class="z-b z-new" :disabled="contact.bad" @click="setApp('Mail'); compose(null, contact.e)">Kirim email</button>
          </div>
          <div v-else class="z-empty">Pilih kontak.</div>
        </div>
      </div>
    </div>

    <!-- ================= CALENDAR ================= -->
    <div v-else-if="app === 'Calendar'" class="z-pane">
      <div class="z-tool"><button class="z-b z-new" @click="addAppt">+ New Appointment</button><i class="z-sep"></i><b>November 2026</b><span class="z-cnt">{{ zm.appts.length }} appointments</span></div>
      <div class="z-month">
        <div v-for="d in WD_LONG" :key="d" class="z-mh">{{ d }}</div>
        <div v-for="i in firstDay" :key="'b' + i" class="z-day off"></div>
        <div v-for="d in 30" :key="d" class="z-day" :class="{ td: d === 23, sel: day === d }" @click="day = d">
          <span>{{ d }}</span><div v-for="a in apptsOn(d)" :key="a.s" class="z-appt" :style="{ background: a.c }" :title="a.t + ' ' + a.s">{{ a.t }} {{ a.s }}</div>
        </div>
      </div>
    </div>

    <!-- ================= TASKS ================= -->
    <div v-else-if="app === 'Tasks'" class="z-pane">
      <form class="z-tool" @submit.prevent="addTask"><input v-model="newTask" class="z-tin" placeholder="Tugas baru, lalu Enter…"><button class="z-b z-new">+ Add</button><span class="z-cnt">{{ zm.tasks.filter(t => !t.done).length }} belum selesai</span></form>
      <div class="z-tasks"><label v-for="(t, i) in zm.tasks" :key="i" class="z-task" :class="{ done: t.done }"><input v-model="t.done" type="checkbox"><span>{{ t.s }}</span><em>{{ t.due }}</em><button type="button" class="z-x" title="Hapus" @click.prevent="zm.tasks.splice(i, 1)">&times;</button></label>
        <p v-if="!zm.tasks.length" class="z-none">Tidak ada tugas.</p></div>
    </div>

    <!-- ================= BRIEFCASE ================= -->
    <div v-else-if="app === 'Briefcase'" class="z-pane">
      <div class="z-tool"><b>Briefcase</b><span class="z-cnt">{{ zm.files.length }} files</span></div>
      <div class="z-split">
        <div class="z-files"><div v-for="f in zm.files" :key="f.n" class="z-frow" :class="{ on: file === f }" @click="file = f"><span class="z-fico" :style="{ background: f.c }">{{ f.k }}</span><b>{{ f.n }}</b><small>{{ f.s }} · {{ f.d }}</small></div></div>
        <div v-if="file" class="z-card"><span class="z-fico lg" :style="{ background: file.c }">{{ file.k }}</span><h3>{{ file.n }}</h3><p>{{ file.s }} · diunggah {{ file.d }}</p>
          <p class="z-fnote" :class="{ bad: file.bad }">{{ file.note }}</p>
          <button class="z-b z-new" @click="openFile(file)">{{ file.bad ? "Analisis di PowerShell" : "Buka" }}</button></div>
        <div v-else class="z-empty">Pilih file.</div>
      </div>
    </div>

    <!-- ================= PREFERENCES ================= -->
    <div v-else class="z-pane z-prefs">
      <h3>Preferences · Mail</h3>
      <label>Reading pane <select v-model="zm.prefs.pane"><option value="bottom">Bottom</option><option value="right">Right</option></select></label>
      <label class="chk"><input v-model="zm.prefs.preview" type="checkbox"> Tampilkan cuplikan isi pesan di daftar</label>
      <label class="chk"><input v-model="zm.prefs.warnExt" type="checkbox"> Tampilkan peringatan untuk email eksternal / gagal SPF</label>
      <label>Signature<textarea v-model="zm.prefs.sig" rows="3"></textarea></label>
      <button class="z-b z-new" @click="toast('Preferences tersimpan')">Save</button>
    </div>
  </div>
</template>

<script setup>
import { markTask } from "@/lab/tasks.js";
import { computed, ref } from "vue";
import { zic } from "@/lab/uiConst.js";
import ZIcon from "../ZIcon.vue";
import { toast, openApp } from "@/lab/labStore.js";
import { zm, sendMail } from "@/lab/zimbra.js";
import { DOM } from "@/lab/labData.js";

const APPS = ["Mail", "Contacts", "Calendar", "Tasks", "Briefcase", "Preferences"];
const FOLD = [["inbox", "Inbox"], ["drafts", "Drafts"], ["sent", "Sent"], ["junk", "Junk"], ["trash", "Trash"]];
const WD = ["S", "M", "T", "W", "T", "F", "S"], WD_LONG = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const firstDay = new Date(Date.UTC(2026, 10, 1)).getUTCDay();

const app = ref("Mail"), cur = ref(null), folder = ref("inbox"), q = ref(""), qIn = ref(""), mode = ref("msg"), menuOpen = ref(false);
const draft = ref(null), contact = ref(null), file = ref(null), day = ref(23), newTask = ref("");

const who = s => { const r = /^"?([^"<]*?)"?\s*<([^>]+)>/.exec(s); return r ? { n: r[1].trim(), a: r[2] } : { n: s, a: s }; };
const hm = t => t.split(" ").pop();
const ampm = t => { const p = hm(t).split(":").map(Number); return ((p[0] % 12) || 12) + ":" + String(p[1]).padStart(2, "0") + (p[0] < 12 ? " AM" : " PM"); };
const longDate = t => { const p = t.split(" "); return `${p[0]}, ${p[2]} ${p[1]}, ${p[3]} ${ampm(t)}`; };
const frag = x => x.body.replace(/\s+/g, " ").trim().slice(0, 110);
const ini = n => n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

const unreadCount = computed(() => zm.mails.filter(m => m.folder === "inbox" && zm.unread[m.id]).length);
const count = f => zm.mails.filter(m => m.folder === f).length;
const rows = computed(() => zm.mails.filter(x => q.value ? (x.subj + " " + x.from + " " + x.body + " " + (x.att ? "attachment" : "")).toLowerCase().includes(q.value) || (q.value === "phishing" && x.id === 1) : x.folder === folder.value)
  .slice().sort((a, c) => hm(c.time).localeCompare(hm(a.time))));
const initials = computed(() => ini(who(cur.value.from).n));
const attName = computed(() => cur.value.att.split(" (")[0]);
const attNote = computed(() => cur.value.att.slice(attName.value.length).trim());
const bodyParts = computed(() => cur.value.body.split(/(https?:\/\/[^\s<]+)/g).map((text, i) => ({ text, url: i % 2 === 1 })));
const contacts = computed(() => zm.contacts.filter(c => !q.value || (c.n + c.e).toLowerCase().includes(q.value)));
const extWarn = computed(() => draft.value && /@/.test(draft.value.to) && !/samudra-logistik\.example\s*$/i.test(draft.value.to));
const apptsOn = d => zm.appts.filter(a => a.d === d).sort((a, b) => a.t.localeCompare(b.t));
const hasAppt = d => zm.appts.some(a => a.d === d);

function setApp(t) { app.value = t; q.value = ""; qIn.value = ""; draft.value = null; }
function search() { q.value = qIn.value.trim().toLowerCase(); cur.value = null; draft.value = null; }
function quick(s) { setApp("Mail"); q.value = s; qIn.value = s; cur.value = null; }
function openFolder(f) { folder.value = f; cur.value = null; q.value = ""; qIn.value = ""; draft.value = null; }
function openMail(x) { if (x.id === 1) markTask("mail"); cur.value = x; delete zm.unread[x.id]; draft.value = null; show("msg"); if (x.folder === "drafts") compose("edit"); }
function show(m) {
  if (m === "orig" && cur.value?.id === 1) markTask("header");
  menuOpen.value = false; mode.value = m;
}
function markUnread() { zm.unread[cur.value.id] = 1; show("msg"); }
function move(to) {
  const m = cur.value; if (!m) return;
  if (m.id === 1 && to === "trash") toast("Email phishing dipindah ke Trash. Ini barang bukti — pulihkan dengan Restore bila perlu.");
  else toast(to === "inbox" ? "Dipindahkan ke Inbox" : to === "junk" ? "Ditandai sebagai spam (Junk)" : "Dipindahkan ke Trash");
  m.folder = to; cur.value = null;
}
const quoteOf = m => "\n\n----- Original Message -----\nFrom: " + m.from + "\nSubject: " + m.subj + "\n\n" + m.body;
function compose(kind, to) {
  const m = cur.value, sig = "\n\n" + zm.prefs.sig;
  if (kind === "edit") { draft.value = { to: m.to, subj: m.subj, body: m.body, editId: m.id }; return; }
  if (!kind) draft.value = { to: to || "", subj: "", body: sig };
  else if (kind === "fwd") draft.value = { to: "", subj: "Fwd: " + m.subj, body: sig + quoteOf(m) };
  else draft.value = { to: who(m.from).a + (kind === "replyall" && m.to ? ", " + m.to : ""), subj: "Re: " + m.subj, body: sig + quoteOf(m) };
}
function send(asDraft) {
  const d = draft.value; if (!d) return;
  if (d.editId) { const i = zm.mails.findIndex(m => m.id === d.editId); if (i >= 0) zm.mails.splice(i, 1); }
  if (!asDraft && d.to.includes(DOM)) { toast("Dibatalkan: jangan membalas pengirim phishing (" + DOM + ")."); return; }
  sendMail({ ...d, draft: asDraft });
  toast(asDraft ? "Draf disimpan" : "Pesan terkirim ke " + d.to);
  draft.value = null; cur.value = null;
}
function reportPhish() {
  menuOpen.value = false;
  if (!cur.value) return;
  sendMail({ to: "soc@samudra-logistik.example", subj: "[PHISHING] " + cur.value.subj, body: "Laporan phishing otomatis.\n" + quoteOf(cur.value) });
  toast("Dilaporkan ke Tim SOC (lihat folder Sent)");
}
function printMail() { menuOpen.value = false; toast("Dikirim ke printer \\\\SLN-PRN-02 (simulasi)"); }
const attWarn = () => toast("Lampiran sudah disalin ke C:\\IR\\evidence - analisis lewat PowerShell, jangan dibuka di Word");
function addContact() {
  const c = { n: "Kontak baru " + (zm.contacts.length + 1), e: "kontak" + (zm.contacts.length + 1) + "@samudra-logistik.example", t: "-", p: "-" };
  zm.contacts.push(c); contact.value = c; toast("Kontak ditambahkan");
}
function addAppt() {
  const s = "Tindak lanjut insiden"; zm.appts.push({ d: day.value, t: "16:00", s, c: "#d13438" });
  toast("Janji temu ditambahkan pada " + day.value + " Nov, 16:00");
}
function addTask() { const s = newTask.value.trim(); if (!s) return; zm.tasks.push({ s, done: false, due: "23 Nov" }); newTask.value = ""; }
function openFile(f) {
  if (f.bad) { openApp("ps"); toast("Jalankan: olevba C:\\IR\\evidence\\surat_panggilan_kejari.docm"); }
  else toast("Membuka " + f.n + " (pratinjau): " + f.note);
}
</script>
