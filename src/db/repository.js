import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

export function openDb(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schema);
  return db;
}

export function createRepository(db) {
  const now = () => new Date().toISOString();

  return {
    db,

    createBatch({ sourceFile, totalRows }) {
      const stmt = db.prepare(
        `INSERT INTO batches (source_file, created_at, total_rows, status)
         VALUES (?, ?, ?, 'processing')`
      );
      const info = stmt.run(sourceFile, now(), totalRows);
      return info.lastInsertRowid;
    },

    updateBatchStatus(batchId, status) {
      db.prepare(`UPDATE batches SET status = ? WHERE id = ?`).run(status, batchId);
    },

    getBatch(batchId) {
      return db.prepare(`SELECT * FROM batches WHERE id = ?`).get(batchId);
    },

    insertVoucher(v) {
      const stmt = db.prepare(
        `INSERT INTO vouchers (
           batch_id, excel_row, tipo_comprobante, punto_venta, cbte_numero,
           doc_tipo, doc_nro, fecha_cbte, imp_neto, imp_iva, imp_total,
           payload_json, status, error_code, error_msg, updated_at
         ) VALUES (
           @batch_id, @excel_row, @tipo_comprobante, @punto_venta, @cbte_numero,
           @doc_tipo, @doc_nro, @fecha_cbte, @imp_neto, @imp_iva, @imp_total,
           @payload_json, @status, @error_code, @error_msg, @updated_at
         )`
      );
      const info = stmt.run({
        cbte_numero: null,
        error_code: null,
        error_msg: null,
        ...v,
        updated_at: now(),
      });
      return info.lastInsertRowid;
    },

    listVouchersByBatch(batchId, status) {
      if (status) {
        return db
          .prepare(`SELECT * FROM vouchers WHERE batch_id = ? AND status = ?`)
          .all(batchId, status);
      }
      return db.prepare(`SELECT * FROM vouchers WHERE batch_id = ?`).all(batchId);
    },

    countByStatus(batchId) {
      return db
        .prepare(
          `SELECT status, COUNT(*) AS n FROM vouchers WHERE batch_id = ? GROUP BY status`
        )
        .all(batchId);
    },

    // TA cache (used by Fase 2)
    getTa(service) {
      return db.prepare(`SELECT * FROM ta_cache WHERE service = ?`).get(service);
    },

    upsertTa({ service, token, sign, expiresAt }) {
      db.prepare(
        `INSERT INTO ta_cache (service, token, sign, expires_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(service) DO UPDATE SET
           token = excluded.token,
           sign = excluded.sign,
           expires_at = excluded.expires_at`
      ).run(service, token, sign, expiresAt);
    },
  };
}
