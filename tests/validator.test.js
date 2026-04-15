import { describe, it, expect } from 'vitest';
import { validateRow, isValidCuit } from '../src/excel/validator.js';

const today = new Date('2026-04-14T12:00:00Z');

function baseRow(over = {}) {
  return {
    excel_row: 2,
    tipo_comprobante: 6,
    punto_venta: 1,
    concepto: 1,
    doc_tipo: 80,
    doc_nro: '20111111112',
    fecha_cbte: '2026-04-14',
    imp_neto: 1000,
    imp_iva: 210,
    imp_total: 1210,
    iva_alicuota_id: 5,
    ...over,
  };
}

describe('isValidCuit', () => {
  it('accepts a valid CUIT', () => {
    expect(isValidCuit('20111111112')).toBe(true);
  });
  it('rejects wrong check digit', () => {
    expect(isValidCuit('20111111113')).toBe(false);
  });
  it('rejects wrong length', () => {
    expect(isValidCuit('2011111111')).toBe(false);
  });
});

describe('validateRow', () => {
  it('accepts a valid FB row', () => {
    const res = validateRow(baseRow(), { today });
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects when imp_total ≠ neto + iva', () => {
    const res = validateRow(baseRow({ imp_total: 1200 }), { today });
    expect(res.ok).toBe(false);
    expect(res.errors.join('|')).toMatch(/imp_total/);
  });

  it('rejects when imp_iva does not match alicuota', () => {
    const res = validateRow(baseRow({ imp_iva: 100, imp_total: 1100 }), { today });
    expect(res.ok).toBe(false);
    expect(res.errors.join('|')).toMatch(/imp_iva/);
  });

  it('rejects fecha fuera de ventana ±5 días', () => {
    const res = validateRow(baseRow({ fecha_cbte: '2026-05-01' }), { today });
    expect(res.ok).toBe(false);
    expect(res.errors.join('|')).toMatch(/fecha_cbte/);
  });

  it('consumidor final debe tener doc_nro = 0', () => {
    const res = validateRow(
      baseRow({ doc_tipo: 99, doc_nro: '12345678', imp_neto: 100, imp_iva: 21, imp_total: 121 }),
      { today }
    );
    expect(res.ok).toBe(false);
    expect(res.errors.join('|')).toMatch(/doc_nro/);
  });
});
