-- Facturas Express — SQLite schema

CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_file TEXT NOT NULL,
  created_at TEXT NOT NULL,
  total_rows INTEGER NOT NULL,
  status TEXT NOT NULL  -- 'processing' | 'completed' | 'failed'
);

CREATE TABLE IF NOT EXISTS vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id INTEGER NOT NULL REFERENCES batches(id),
  excel_row INTEGER NOT NULL,
  tipo_comprobante INTEGER NOT NULL,
  punto_venta INTEGER NOT NULL,
  cbte_numero INTEGER,           -- asignado al chunkear
  doc_tipo INTEGER NOT NULL,
  doc_nro TEXT NOT NULL,
  fecha_cbte TEXT NOT NULL,
  imp_neto REAL NOT NULL,
  imp_iva REAL NOT NULL,
  imp_total REAL NOT NULL,
  payload_json TEXT NOT NULL,    -- snapshot del payload enviado
  status TEXT NOT NULL,          -- 'pending' | 'sent' | 'approved' | 'rejected' | 'error'
  cae TEXT,
  cae_vto TEXT,
  error_code TEXT,
  error_msg TEXT,
  pdf_path TEXT,
  attempts INTEGER DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vouchers_batch ON vouchers(batch_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_vouchers_unique
  ON vouchers(tipo_comprobante, punto_venta, cbte_numero)
  WHERE cbte_numero IS NOT NULL;

CREATE TABLE IF NOT EXISTS ta_cache (
  service TEXT PRIMARY KEY,      -- 'wsfe', etc.
  token TEXT NOT NULL,
  sign TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
