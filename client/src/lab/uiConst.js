// Konstanta UI workstation (ikon SVG & menu), dipakai lewat v-html.

export const USER_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.6 3.8-7.5 8.5-7.5s8.5 2.9 8.5 7.5z"/></svg>';
export const SPIN = '<div class="wspin"><i></i><i></i><i></i><i></i><i></i></div>';
export const WINLOGO = '<svg class="winlogo" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z"/></svg>';
export const SM_ICO = {
  search: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10.3 10.3L14.5 14.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  power: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8v6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M4.6 3.9a5.5 5.5 0 1 0 6.8 0" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  chev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  txt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#f5f5f5"/><path d="M15 2.5V7h4.5" fill="#d0d0d0"/><path d="M8 11h8M8 14h8M8 17h5" stroke="#4a7fd1" stroke-width="1.2"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5h10l4.5 4.5v14.5H5z" fill="#f5f5f5"/><path d="M15 2.5V7h4.5" fill="#d0d0d0"/><rect x="3" y="12" width="12" height="6" rx="1" fill="#d13438"/><text x="9" y="16.6" font-size="4.4" font-family="Segoe UI,sans-serif" font-weight="700" fill="#fff" text-anchor="middle">PDF</text></svg>',
  eml: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" fill="#0f5aa8"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="#fff" stroke-width="1.3"/></svg>'
};
export const SM_EXTRA = [
  { name: "Edge", c: "linear-gradient(135deg,#35c1f1,#1b7fd6 55%,#37c26f)", l: "e" },
  { name: "File Explorer", c: "linear-gradient(180deg,#ffd75e,#f0b429)", l: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 6h7l2 2h9v11H3z" fill="#fff8"/></svg>' },
  { name: "Settings", c: "#5b6b7f", l: '<svg viewBox="0 0 16 16" width="18" height="18"><circle cx="8" cy="8" r="2.4" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>' },
  { name: "Microsoft Store", c: "linear-gradient(135deg,#2b87e3,#7a4fe0)", l: "&#9638;" },
  { name: "Calculator", c: "#3a3a3a", l: "=" },
  { name: "Photos", c: "linear-gradient(135deg,#2fb4f5,#2564c9)", l: "&#9650;" },
  { name: "Snipping Tool", c: "linear-gradient(135deg,#e0457b,#a03ad6)", l: "&#9986;" },
  { name: "Task Manager", c: "#1e7b4f", l: "&#8767;" }
];
export const SM_REC = [
  { name: "IR-notes.txt", sub: "23 Nov", ico: "txt", note: "Catatan IR INC-2026-1201-003\r\n- pelapor: Bayu Firmansyah\r\n- host: SLN-LT-0231\r\n" },
  { name: "Surat Panggilan Kejaksaan.eml", sub: "Zimbra Mail \xb7 23 Nov", ico: "eml", app: "mail" },
  { name: "laporan_q3.pdf", sub: "20 Nov", ico: "pdf" },
  { name: "catatan.txt", sub: "18 Nov", ico: "txt", note: "belanja ATK, jadwal printer\r\n" },
  { name: "C:\\IR\\evidence", sub: "File Explorer · 23 Nov", ico: "txt", app: "explorer" },
  { name: "Tensi · Riwayat perlindungan", sub: "Tensi · hari ini", ico: "eml", app: "tensi" }
];
export const GLYPH = {
  min: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M0 5.5h10" stroke="currentColor" stroke-width="1"/></svg>',
  max: '<svg viewBox="0 0 10 10" aria-hidden="true"><rect x=".5" y=".5" width="9" height="9" rx="1" fill="none" stroke="currentColor"/></svg>',
  res: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 2.5V1.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" fill="none" stroke="currentColor"/><rect x=".5" y="2.5" width="7" height="7" rx="1" fill="none" stroke="currentColor"/></svg>',
  close: '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M.5.5l9 9M9.5.5l-9 9" stroke="currentColor" stroke-width="1"/></svg>'
};
export const ZI = {
  caret: '<path d="M4 6l4 4 4-4"/>', caretr: '<path d="M6 4l4 4-4 4"/>', search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>',
  inbox: '<path d="M2 9l2-6h8l2 6v4H2z"/><path d="M2 9h3.5l1 1.5h3l1-1.5H14"/>', drafts: '<path d="M3 13l1-3 7-7 2 2-7 7z"/><path d="M9.5 4.5l2 2"/>',
  sent: '<path d="M1.5 7.5L14.5 2 11 14 8 9.5z"/><path d="M8 9.5L14.5 2"/>', junk: '<circle cx="8" cy="8" r="6"/><path d="M3.8 3.8l8.4 8.4"/>',
  trash: '<path d="M2.5 4h11"/><path d="M6 4V2.5h4V4"/><path d="M4 4l.8 9.5h6.4L12 4"/>', gear: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/>',
  clip: '<path d="M10.5 4.5l-5 5a1.4 1.4 0 002 2l5.5-5.5a3 3 0 00-4.2-4.2L3.3 7.3a4.2 4.2 0 006 6l4-4"/>', flag: '<path d="M3.5 14.5V2"/><path d="M3.5 2.5h9l-2.2 3.2 2.2 3.3h-9"/>',
  new: '<rect x="1.5" y="3.5" width="13" height="9" rx="1"/><path d="M2 4l6 5 6-5"/>', reply: '<path d="M6.5 4L2.5 8l4 4"/><path d="M2.5 8H10a4 4 0 014 4v1"/>',
  replyall: '<path d="M8 4L4 8l4 4"/><path d="M5 4L1 8l4 4"/><path d="M4 8h6.5a4 4 0 014 4v1"/>', fwd: '<path d="M9.5 4l4 4-4 4"/><path d="M13.5 8H6a4 4 0 00-4 4v1"/>',
  del: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>', spam: '<path d="M8 1.5l6 2.5v4c0 3.5-2.6 5.8-6 6.5-3.4-.7-6-3-6-6.5V4z"/><path d="M8 5v3.5M8 10.5v.5"/>',
  tag: '<path d="M2 2.5h6l6 6-5.5 5.5-6-6z"/><circle cx="5" cy="5.5" r="1"/>'
};
export const zic = k => `<svg viewBox="0 0 16 16" aria-hidden="true">${ZI[k]}</svg>`;
export const NP_ICO = '<svg class="np-ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2" width="11" height="12.5" rx="1.6" fill="#fff" stroke="#2f6fc9"/><path d="M5 6h6M5 8.5h6M5 11h4" stroke="#2f6fc9" stroke-linecap="round"/><path d="M5 .9v2.4M8 .9v2.4M11 .9v2.4" stroke="#1f4e8f" stroke-width="1.3" stroke-linecap="round"/></svg>';
export const NP_MENU = {
  file: [["new", "New tab", "Ctrl+N"], ["newwin", "New window", "Ctrl+Shift+N"], ["open", "Open", "Ctrl+O"], ["save", "Save", "Ctrl+S"], ["saveas", "Save as", "Ctrl+Shift+S"], ["saveall", "Save all", "Ctrl+Alt+S"], "-", ["setup", "Page setup", ""], ["print", "Print", "Ctrl+P"], "-", ["close", "Close tab", "Ctrl+W"], ["closewin", "Close window", "Ctrl+Shift+W"], ["exit", "Exit", ""]],
  edit: [["undo", "Undo", "Ctrl+Z"], "-", ["cut", "Cut", "Ctrl+X"], ["copy", "Copy", "Ctrl+C"], ["paste", "Paste", "Ctrl+V"], ["del", "Delete", "Del"], "-", ["find", "Find", "Ctrl+F"], ["findnext", "Find next", "F3"], ["findprev", "Find previous", "Shift+F3"], ["replace", "Replace", "Ctrl+H"], ["goto", "Go to", "Ctrl+G"], "-", ["all", "Select all", "Ctrl+A"], ["time", "Time/Date", "F5"], "-", ["font", "Font", ""]],
  view: [["zin", "Zoom in", "Ctrl+Plus"], ["zout", "Zoom out", "Ctrl+Minus"], ["z0", "Restore default zoom", "Ctrl+0"], "-", ["sb", "Status bar", "", "sb"], ["wrap", "Word wrap", "", "wrap"]]
};
export const NP_NA = {};
