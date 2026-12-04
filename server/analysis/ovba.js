// Kode sumber makro VBA dari vbaProject.bin / dokumen Office biner.
// Modul VBA disimpan terkompresi (MS-OVBA 2.4.1). Setiap container diawali byte 0x01 lalu chunk yang
// isinya dimulai dengan "Attribute VB_Name"; delapan byte pertama selalu literal sehingga pola
// 0x00 "Attribut" bisa dicari langsung di file (teknik yang sama dipakai olevba saat memindai data mentah).

/** Dekompresi satu CompressedContainer mulai dari offset `off`. */
export function decompress(buf, off) {
  if (buf[off] !== 0x01) return null;
  let p = off + 1;
  const out = [];
  while (p + 2 <= buf.length) {
    const hdr = buf.readUInt16LE(p);
    if (((hdr >> 12) & 0x7) !== 0x3) break;           // signature chunk harus 0b011
    const end = Math.min(buf.length, p + (hdr & 0x0fff) + 3);
    const compressed = (hdr >> 15) & 1;
    p += 2;
    const chunkStart = out.length;
    if (!compressed) { while (p < end && out.length - chunkStart < 4096) out.push(buf[p++]); continue; }
    while (p < end) {
      const flags = buf[p++];
      for (let bit = 0; bit < 8 && p < end; bit++) {
        if (!((flags >> bit) & 1)) { out.push(buf[p++]); continue; }
        if (p + 2 > end) { p = end; break; }
        const tok = buf.readUInt16LE(p); p += 2;
        const diff = out.length - chunkStart;
        let bc = 4; while ((1 << bc) < diff) bc++;
        const lenMask = 0xffff >> bc;
        const len = (tok & lenMask) + 3, dist = (tok >> (16 - bc)) + 1;
        if (dist > out.length) return Buffer.from(out);
        for (let i = 0; i < len; i++) out.push(out[out.length - dist]);
      }
    }
    if (out.length > 2_000_000) break;
  }
  return Buffer.from(out);
}

const SIG = Buffer.from("\x00Attribut", "latin1");

/** @returns {{name:string, code:string}[]} modul VBA yang berhasil didekompresi */
export function findVbaModules(buf) {
  const mods = [], seen = new Set();
  for (let i = buf.indexOf(SIG); i >= 0; i = buf.indexOf(SIG, i + 1)) {
    const start = i - 3;
    if (start < 0 || buf[start] !== 0x01) continue;
    let code;
    try { code = decompress(buf, start)?.toString("latin1"); } catch { continue; }
    if (!code || !code.startsWith("Attribut")) continue;
    if (seen.has(code)) continue;
    seen.add(code);
    const name = /Attribute VB_Name = "([^"]+)"/.exec(code)?.[1] || `Module${mods.length + 1}`;
    mods.push({ name, code: code.replace(/\r\n?/g, "\n") });
  }
  return mods;
}

/** Kompres teks menjadi container MS-OVBA (hanya token literal; valid untuk dekompresor standar). */
export function compressLiteral(text) {
  const src = Buffer.from(text, "latin1"), parts = [Buffer.from([0x01])];
  for (let c = 0; c < src.length; c += 4096) {
    const chunk = src.subarray(c, c + 4096), body = [];
    for (let i = 0; i < chunk.length; i += 8) { body.push(0x00); for (const b of chunk.subarray(i, i + 8)) body.push(b); }
    const hdr = Buffer.alloc(2);
    hdr.writeUInt16LE(0x8000 | 0x3000 | ((body.length + 2 - 3) & 0x0fff), 0);
    parts.push(hdr, Buffer.from(body));
  }
  return Buffer.concat(parts);
}
