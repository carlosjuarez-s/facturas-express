#!/usr/bin/env node
import { Command } from 'commander';
import path from 'node:path';
import { loadConfig } from './config.js';
import { getLogger } from './utils/logger.js';
import { openDb, createRepository } from './db/repository.js';
import { readExcel } from './excel/reader.js';
import { validateRows } from './excel/validator.js';

const program = new Command();
program
  .name('facturas-express')
  .description('Facturación masiva contra ARCA desde un Excel.')
  .version('0.1.0');

program
  .command('process')
  .description('Procesa un Excel: valida y (en Fase 2+) emite comprobantes.')
  .requiredOption('-i, --input <path>', 'Excel de entrada (.xlsx)')
  .option('-e, --env <env>', 'homo | prod', 'homo')
  .option('--dry-run', 'Valida sin enviar a ARCA', false)
  .action(async (opts) => {
    const config = loadConfig();
    const log = getLogger(config.log.level);
    const db = openDb(config.db.path);
    const repo = createRepository(db);

    const inputPath = path.resolve(opts.input);
    log.info({ input: inputPath, env: opts.env, dryRun: opts.dryRun }, 'processing batch');

    const { rows, unknownHeaders } = await readExcel(inputPath);
    if (unknownHeaders?.length) {
      log.warn({ unknownHeaders }, 'Excel contiene columnas no reconocidas (se ignoran)');
    }
    log.info({ rowCount: rows.length }, 'filas leídas');

    const { valid, invalid } = validateRows(rows);
    log.info({ valid: valid.length, invalid: invalid.length }, 'validación completa');

    const batchId = repo.createBatch({ sourceFile: inputPath, totalRows: rows.length });
    log.info({ batchId }, 'batch creado');

    for (const item of invalid) {
      repo.insertVoucher({
        batch_id: batchId,
        excel_row: item.excel_row,
        tipo_comprobante: Number(item.row.tipo_comprobante) || 0,
        punto_venta: Number(item.row.punto_venta) || 0,
        doc_tipo: Number(item.row.doc_tipo) || 0,
        doc_nro: String(item.row.doc_nro ?? ''),
        fecha_cbte: String(item.row.fecha_cbte ?? ''),
        imp_neto: Number(item.row.imp_neto) || 0,
        imp_iva: Number(item.row.imp_iva) || 0,
        imp_total: Number(item.row.imp_total) || 0,
        payload_json: JSON.stringify(item.row),
        status: 'error',
        error_code: 'VALIDATION',
        error_msg: item.errors.join('; '),
      });
      log.warn({ excel_row: item.excel_row, errors: item.errors }, 'fila inválida');
    }

    if (opts.dryRun) {
      repo.updateBatchStatus(batchId, 'completed');
      log.info({ batchId, valid: valid.length, invalid: invalid.length }, 'dry-run terminado');
      return;
    }

    // Fase 2+: enviar a ARCA, persistir, generar PDFs.
    log.warn('envío a ARCA aún no implementado (Fase 2). Usá --dry-run por ahora.');
    repo.updateBatchStatus(batchId, 'completed');
  });

program
  .command('report')
  .description('Reporte de estado de un batch')
  .requiredOption('-b, --batch-id <id>', 'ID del batch')
  .action(async (opts) => {
    const config = loadConfig();
    const log = getLogger(config.log.level);
    const db = openDb(config.db.path);
    const repo = createRepository(db);
    const batch = repo.getBatch(Number(opts.batchId));
    if (!batch) {
      log.error({ batchId: opts.batchId }, 'batch no encontrado');
      process.exit(1);
    }
    const counts = repo.countByStatus(batch.id);
    log.info({ batch, counts }, 'reporte');
  });

// Placeholder commands (Fase 3+)
program.command('resume').description('[Fase 5] Reanuda un batch interrumpido').action(() => {
  console.error('resume no implementado aún (Fase 5).');
  process.exit(2);
});
program.command('retry').description('[Fase 5] Reintenta vouchers en error').action(() => {
  console.error('retry no implementado aún (Fase 5).');
  process.exit(2);
});
program.command('pdf').description('[Fase 4] Re-genera PDFs de un batch').action(() => {
  console.error('pdf no implementado aún (Fase 4).');
  process.exit(2);
});
program.command('check').description('[Fase 5] Consulta estado en ARCA').action(() => {
  console.error('check no implementado aún (Fase 5).');
  process.exit(2);
});

program.parseAsync().catch((err) => {
  const log = getLogger();
  log.error({ err: { message: err.message, stack: err.stack } }, 'fallo');
  process.exit(1);
});
