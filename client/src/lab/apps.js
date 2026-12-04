// Daftar aplikasi di desktop SOC-WS01. Tambah aplikasi baru cukup di sini + komponennya di components/lab/apps.
import MailApp from "@/components/lab/apps/MailApp.vue";
import WazuhApp from "@/components/lab/apps/WazuhApp.vue";
import ThreatLensApp from "@/components/lab/apps/ThreatLensApp.vue";
import NotepadApp from "@/components/lab/apps/NotepadApp.vue";
import PowerShellApp from "@/components/lab/apps/PowerShellApp.vue";
import UsbGuardApp from "@/components/lab/apps/UsbGuardApp.vue";
import { markRaw } from "vue";

export const APPS = [
  { id: "mail", name: "Zimbra Mail", c: "#0f5aa8", l: "Z", light: true, w: 1000, h: 580, component: MailApp },
  { id: "wazuh", name: "Wazuh", c: "#1f7a8c", l: "W", light: true, w: 1040, h: 600, component: WazuhApp },
  { id: "tl", name: "Adhyaksa ThreatLens", c: "#7a3fd1", l: "AT", w: 980, h: 540, component: ThreatLensApp },
  { id: "notes", name: "Notepad", c: "#2f6fc9", l: "N", light: true, w: 520, h: 360, component: NotepadApp, customTitle: true },
  { id: "ps", name: "PowerShell", c: "#012456", l: ">_", w: 820, h: 460, component: PowerShellApp },
  { id: "usbguard", name: "USB Guard", c: "#0e7a4f", l: "U", light: true, w: 900, h: 500, component: UsbGuardApp }
].map(a => ({ ...a, component: markRaw(a.component) }));

export const appById = id => APPS.find(a => a.id === id);
