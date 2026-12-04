-- Skema SQLite Adhyaksa ThreatLens (versi 2). Semua bukti berasal dari analisis file/teks yang diunggah analis.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS cases (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,          -- INC-YYYYMMDD-NNN
  title       TEXT NOT NULL DEFAULT '',
  summary     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  verdict     TEXT NOT NULL DEFAULT 'auto',
  note        TEXT NOT NULL DEFAULT '',
  approver    TEXT NOT NULL DEFAULT '',
  agent_done  INTEGER NOT NULL DEFAULT 0,
  risk_json   TEXT,                          -- hasil score() terakhir
  agent_log   TEXT                           -- JSON log orkestrasi Hermes terakhir
);

-- File / teks yang dikirim analis (dan lampiran/isi arsip hasil ekstraksi). Isi file asli TIDAK disimpan,
-- hanya hash, hasil analisis, dan rencana CDR (agar malware tidak tersimpan di disk server).
CREATE TABLE IF NOT EXISTS artifacts (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id           INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  parent_id         INTEGER REFERENCES artifacts(id) ON DELETE CASCADE,
  source_key        TEXT NOT NULL,
  name              TEXT NOT NULL,
  kind              TEXT NOT NULL,
  kind_label        TEXT NOT NULL,
  size              INTEGER NOT NULL,
  sha256            TEXT NOT NULL,
  sha1              TEXT NOT NULL,
  md5               TEXT NOT NULL,
  verdict           TEXT NOT NULL,
  details_json      TEXT NOT NULL,
  cdr_plan_json     TEXT,                    -- {kind, removed, text} | {blocked}
  cdr_at            TEXT,                    -- kapan CDR dijalankan petugas
  cdr_downloaded_at TEXT,
  created_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_artifacts_case ON artifacts(case_id);

CREATE TABLE IF NOT EXISTS evidence (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id     INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  artifact_id INTEGER REFERENCES artifacts(id) ON DELETE CASCADE,
  source_key  TEXT NOT NULL,
  host        TEXT NOT NULL,
  indicator   TEXT NOT NULL,
  type        TEXT NOT NULL,
  result      TEXT NOT NULL CHECK (result IN ('malicious','suspicious','benign','unknown')),
  severity    INTEGER NOT NULL,
  confidence  REAL NOT NULL,
  detail      TEXT NOT NULL,
  reference   TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_evidence_case ON evidence(case_id);

-- Keputusan Active Response. Tindakan diusulkan dari bukti; detailnya disalin agar tetap tercatat
-- walaupun bukti pendukungnya kemudian dihapus.
CREATE TABLE IF NOT EXISTS decisions (
  case_id       INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  response_id   TEXT NOT NULL,               -- mis. ip:203.0.113.47
  action        TEXT NOT NULL,
  target        TEXT NOT NULL,
  cmd           TEXT NOT NULL,
  decision      TEXT NOT NULL CHECK (decision IN ('approve','reject')),
  authorized_by TEXT NOT NULL,
  dispatch      TEXT NOT NULL DEFAULT '',    -- hasil pengiriman ke Wazuh / tindakan lokal
  created_at    TEXT NOT NULL,
  PRIMARY KEY (case_id, response_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id    INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  actor      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_case ON audit_log(case_id);

CREATE TABLE IF NOT EXISTS exports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id    INTEGER NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('pdf','json')),
  created_at TEXT NOT NULL
);

-- Basis threat intel lokal: domain, IP, hash, nomor HP, perangkat USB.
CREATE TABLE IF NOT EXISTS threat_intel (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT NOT NULL,
  value      TEXT NOT NULL,
  verdict    TEXT NOT NULL CHECK (verdict IN ('malicious','suspicious','benign')),
  severity   INTEGER NOT NULL,
  confidence REAL NOT NULL,
  source     TEXT NOT NULL,
  detail     TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (type, value)
);

-- Pengaturan aplikasi (mis. koneksi AI). API key tidak pernah dikirim balik ke browser.
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
