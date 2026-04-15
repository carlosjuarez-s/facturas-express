// Fase 4: Generación del string del QR ARCA según spec §9.

import QRCode from 'qrcode';

const QR_BASE = 'https://www.arca.gob.ar/fe/qr/?p=';

/**
 * Build the ARCA QR URL given the invoice payload.
 * @param {object} p
 * @returns {string} full URL including ?p=<base64>
 */
export function buildArcaQrUrl(p) {
  const payload = {
    ver: 1,
    fecha: p.fecha,
    cuit: Number(p.cuit),
    ptoVta: Number(p.ptoVta),
    tipoCmp: Number(p.tipoCmp),
    nroCmp: Number(p.nroCmp),
    importe: Number(p.importe),
    moneda: p.moneda ?? 'PES',
    ctz: Number(p.ctz ?? 1),
    tipoDocRec: Number(p.tipoDocRec),
    nroDocRec: Number(p.nroDocRec),
    tipoCodAut: p.tipoCodAut ?? 'E',
    codAut: Number(p.codAut),
  };
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  return QR_BASE + b64;
}

export async function qrPngBuffer(url) {
  return QRCode.toBuffer(url, { errorCorrectionLevel: 'M', margin: 1, width: 200 });
}
