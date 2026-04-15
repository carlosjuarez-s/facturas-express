import ExcelJS from 'exceljs';

const REQUIRED_COLUMNS = [
  'tipo_comprobante',
  'punto_venta',
  'concepto',
  'doc_tipo',
  'doc_nro',
  'fecha_cbte',
  'imp_neto',
  'imp_iva',
  'imp_total',
  'iva_alicuota_id',
];

const OPTIONAL_COLUMNS = [
  'moneda_id',
  'moneda_cotiz',
  'concepto_descripcion',
  'email_cliente',
];

const ALL_COLUMNS = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS];

function normalizeHeader(h) {
  return String(h ?? '').trim().toLowerCase();
}

function cellToString(cell) {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === 'object' && 'text' in cell) return String(cell.text ?? '');
  if (typeof cell === 'object' && 'result' in cell) return String(cell.result ?? '');
  return String(cell);
}

/**
 * Reads the first worksheet and returns rows as plain objects keyed by header.
 * Also returns the excel_row (1-based, including header).
 */
export async function readExcel(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error(`No worksheets found in ${filePath}`);

  const headerRow = ws.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    headers[colNumber] = normalizeHeader(cell.value);
  });

  // Validate required columns are present
  const presentHeaders = new Set(headers.filter(Boolean));
  const missing = REQUIRED_COLUMNS.filter((c) => !presentHeaders.has(c));
  if (missing.length > 0) {
    throw new Error(`Excel missing required columns: ${missing.join(', ')}`);
  }

  const unknown = [...presentHeaders].filter((h) => !ALL_COLUMNS.includes(h));
  if (unknown.length > 0) {
    // Don't throw, but surface via a logger in the caller; include as a property
    // We attach unknown headers to the returned object for the caller to log.
  }

  const rows = [];
  for (let rowNumber = 2; rowNumber <= ws.rowCount; rowNumber++) {
    const row = ws.getRow(rowNumber);
    if (!row.hasValues) continue;
    const obj = { excel_row: rowNumber };
    let hasAny = false;
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const header = headers[colNumber];
      if (!header) return;
      obj[header] = cell.value;
      hasAny = true;
    });
    if (hasAny) rows.push(obj);
  }

  return { rows, headers: headers.filter(Boolean), unknownHeaders: unknown };
}

export { REQUIRED_COLUMNS, OPTIONAL_COLUMNS, ALL_COLUMNS, cellToString };
