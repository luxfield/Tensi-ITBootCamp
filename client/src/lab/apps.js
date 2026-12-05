// Daftar aplikasi di desktop SOC-WS01. Tambah aplikasi baru cukup di sini + komponennya di components/lab/apps.
// startOnly = hanya ada di Start menu (tidak dipasang di desktop/taskbar), tetap muncul di taskbar saat berjalan.
import MailApp from "@/components/lab/apps/MailApp.vue";
import WazuhApp from "@/components/lab/apps/WazuhApp.vue";
import ThreatLensApp from "@/components/lab/apps/ThreatLensApp.vue";
import NotepadApp from "@/components/lab/apps/NotepadApp.vue";
import PowerShellApp from "@/components/lab/apps/PowerShellApp.vue";
import TensiApp from "@/components/lab/apps/TensiApp.vue";
import ExplorerApp from "@/components/lab/apps/ExplorerApp.vue";
import TaskMgrApp from "@/components/lab/apps/TaskMgrApp.vue";
import CalcApp from "@/components/lab/apps/CalcApp.vue";
import SettingsApp from "@/components/lab/apps/SettingsApp.vue";
import { markRaw } from "vue";

export const APPS = [
  { id: "tensi", name: "Tensi", c: "linear-gradient(135deg,#ff4d6d,#be123c)", l: "T", light: true, w: 1000, h: 600, component: TensiApp },
  { id: "mail", name: "Zimbra Mail", c: "#0f5aa8", l: "Z", light: true, w: 1000, h: 580, component: MailApp },
  { id: "wazuh", name: "Wazuh", c: "#1f7a8c", l: "W", light: true, w: 1080, h: 620, component: WazuhApp },
  { id: "ps", name: "PowerShell", c: "#012456", l: ">_", w: 820, h: 460, component: PowerShellApp },
  { id: "notes", name: "Notepad", c: "#2f6fc9", l: "N", light: true, w: 520, h: 360, component: NotepadApp, customTitle: true },
  { id: "tl", name: "Adhyaksa ThreatLens", c: "#7a3fd1", l: "AT", w: 980, h: 540, component: ThreatLensApp },
  { id: "explorer", name: "File Explorer", c: "linear-gradient(180deg,#ffd75e,#f0b429)", l: "📁", light: true, w: 820, h: 480, component: ExplorerApp, startOnly: true },
  { id: "taskmgr", name: "Task Manager", c: "#1e7b4f", l: "≋", light: true, w: 820, h: 480, component: TaskMgrApp, startOnly: true },
  { id: "settings", name: "Settings", c: "#5b6b7f", l: "⚙", light: true, w: 860, h: 520, component: SettingsApp, startOnly: true },
  { id: "calc", name: "Calculator", c: "#3a3a3a", l: "=", w: 320, h: 470, component: CalcApp, startOnly: true }
].map(a => ({ ...a, component: markRaw(a.component) }));

export const appById = id => APPS.find(a => a.id === id);
