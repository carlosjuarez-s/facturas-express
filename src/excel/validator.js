// Per spec §5: validation rules for each input row.

const TIPOS_COMPROBANTE_VALIDOS = new Set([1, 6, 11]); // FA, FB, FC
const CONCEPTOS_VALIDOS = new Set([1, 2, 3]);
const DOC_TIPOS_VALIDOS = new Set([80, 86, 96, 99]);
const ALICUOTA_IDS = new Map([
  [3, 0],
  [4, 10.5],
  [5, 21],
  [6, 27],
]);
const MONTO_TOLERANCE = 0.01;
const FECHA_WINDOW_DAYS = 5;

function toNumber(v) {
  if (typeof v === 'number') return v;
  if (v === null || v === undefined || v === '') return NaN;
  if (typeof v === 'object' && 'result' in v) return Number(v.result);
  return Number(v);
}

function toInt(v) {
  const n = toNumber(v);
  return Number.isInteger(n) ? n : NaN;
}

function toDateString(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string') {
    // accept YYYY-MM-DD or ISO
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  }
  return null;
}

function approxEq(a, b, tol = MONTO_TOLERANCE) {
  return Math.abs(a - b) <= tol;
}

function daysBetween(a, b) {
  const MS = 24 * 60 * 60 * 1000;
  return Math.round((a.getTime() - b.getTime()) / MS);
}

// CUIT check-digit validation
export function isValidCuit(raw) {
  const s = String(raw ?? '').replace(/\D/g, '');
  if (s.length !== 11) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let acc = 0;
  for (let i = 0; i < 10; i++) acc += Number(s[i]) * weights[i];
  let check = 11 - (acc % 11);
  if (check === 11) check = 0;
  if (check === 10) return false;
  return check === Number(s[10]);
}

/**
 * Validate a single row. Returns { ok, errors: [], normalized }.
 */
export function validateRow(row, { today = new Date() } = {}) {
  const errors = [];
  const n = {
    excel_row: row.excel_row,
    tipo_comprobante: toInt(row.tipo_comprobante),
    punto_venta: toInt(row.punto_venta),
    concepto: toInt(row.concepto),
    doc_tipo: toInt(row.doc_tipo),
    doc_nro: String(row.doc_nro ?? '').trim(),
    fecha_cbte: toDateString(row.fecha_cbte),
    imp_neto: toNumber(row.imp_neto),
    imp_iva: toNumber(row.imp_iva),
    imp_total: toNumber(row.imp_total),
    iva_alicuota_id: toInt(row.iva_alicuota_id),
    moneda_id: (row.moneda_id ?? 'PES').toString().toUpperCase(),
    moneda_cotiz: row.moneda_cotiz === undefined || row.moneda_cotiz === null || row.moneda_cotiz === ''
      ? 1
      : toNumber(row.moneda_cotiz),
    concepto_descripcion: row.concepto_descripcion ? String(row.concepto_descripcion) : '',
    email_cliente: row.email_cliente ? String(row.email_cliente) : '',
  };

  if (!TIPOS_COMPROBANTE_VALIDOS.has(n.tipo_comprobante)) {
    errors.push(`tipo_comprobante inválido: ${row.tipo_comprobante} (esperado 1|6|11)`);
  }
  if (!Number.isInteger(n.punto_venta) || n.punto_venta < 1) {
    errors.push(`punto_venta inválido: ${row.punto_venta}`);
  }
  if (!CONCEPTOS_VALIDOS.has(n.concepto)) {
    errors.push(`concepto inválido: ${row.concepto} (esperado 1|2|3)`);
  }
  if (!DOC_TIPOS_VALIDOS.has(n.doc_tipo)) {
    errors.push(`doc_tipo inválido: ${row.doc_tipo}`);
  }

  // doc_nro rules
  if (n.doc_tipo === 99) {
    if (n.doc_nro !== '0' && n.doc_nro !== '') {
      errors.push(`doc_nro debe ser 0 para consumidor final (doc_tipo=99)`);
    }
  } else if (n.doc_tipo === 80) {
    if (!isValidCuit(n.doc_nro)) errors.push(`CUIT inválido: ${n.doc_nro}`);
  } else if (n.doc_tipo === 86) {
    if (!/^\d{11}$/.test(n.doc_nro)) errors.push(`CUIL debe tener 11 dígitos: ${n.doc_nro}`);
  } else if (n.doc_tipo === 96) {
    if (!/^\d{7,9}$/.test(n.doc_nro)) errors.push(`DNI inválido: ${n.doc_nro}`);
  }

  // fecha window
  if (!n.fecha_cbte) {
    errors.push(`fecha_cbte inválida: ${row.fecha_cbte} (esperado YYYY-MM-DD)`);
  } else {
    const f = new Date(`${n.fecha_cbte}T00:00:00Z`);
    const t0 = new Date(today.toISOString().slice(0, 10) + 'T00:00:00Z');
    const diff = Math.abs(daysBetween(f, t0));
    if (diff > FECHA_WINDOW_DAYS) {
      errors.push(`fecha_cbte fuera de ventana de ±${FECHA_WINDOW_DAYS} días: ${n.fecha_cbte}`);
    }
  }

  // amounts
  for (const k of ['imp_neto', 'imp_iva', 'imp_total']) {
    if (!Number.isFinite(n[k])) errors.push(`${k} inválido: ${row[k]}`);
  }

  if (Number.isFinite(n.imp_neto) && Number.isFinite(n.imp_iva) && Number.isFinite(n.imp_total)) {
    if (!approxEq(n.imp_neto + n.imp_iva, n.imp_total)) {
      errors.push(
        `imp_total (${n.imp_total}) ≠ imp_neto + imp_iva (${n.imp_neto} + ${n.imp_iva} = ${(n.imp_neto + n.imp_iva).toFixed(2)})`
      );
    }
    const alicuotaPct = ALICUOTA_IDS.get(n.iva_alicuota_id);
    if (alicuotaPct === undefined) {
      errors.push(`iva_alicuota_id inválido: ${n.iva_alicuota_id}`);
    } else {
      const ivaCalc = n.imp_neto * (alicuotaPct / 100);
      if (!approxEq(ivaCalc, n.imp_iva)) {
        errors.push(
          `imp_iva (${n.imp_iva}) no coincide con imp_neto*${alicuotaPct}%: esperado ~${ivaCalc.toFixed(2)}`
        );
      }
    }
  }

  if (!Number.isFinite(n.moneda_cotiz) || n.moneda_cotiz <= 0) {
    errors.push(`moneda_cotiz inválida: ${row.moneda_cotiz}`);
  }

  return { ok: errors.length === 0, errors, normalized: n };
}

/**
 * Validate all rows. Returns { valid: [], invalid: [{row, errors}] }.
 */
export function validateRows(rows, opts) {
  const valid = [];
  const invalid = [];
  for (const row of rows) {
    const res = validateRow(row, opts);
    if (res.ok) valid.push(res.normalized);
    else invalid.push({ excel_row: row.excel_row, row, errors: res.errors });
  }
  return { valid, invalid };
}
