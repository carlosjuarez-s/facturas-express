# Facturas Express

App Node.js para facturación masiva contra ARCA (ex AFIP) desde un Excel.

Lee un `.xlsx` con filas de facturas, las emite contra los Web Services de ARCA, persiste el estado (CAE o error) y genera PDFs con QR fiscal. Homologación primero, producción detrás de flag.

## Estado

**Fase 1 — Skeleton (en curso)**. Implementado: estructura, config, logger, DB (SQLite), lectura de Excel, validador de filas, CLI mínimo con `commander`.

Fases 2-6 siguen la [spec técnica](https://www.notion.so/3425a6123af08122aac6c8c000fa6998) — cada fase en un PR separado.

## Requisitos

- Node 20+ LTS
- OpenSSL (para generar el par de claves del certificado ARCA)

## Setup

```bash
npm install
cp .env.example .env
# editar .env con tu CUIT, punto de venta, paths de certificados
```

Generar certificado (ver spec §11):

```bash
openssl genrsa -out certs/key.pem 2048
openssl req -new -key certs/key.pem \
  -subj "/C=AR/O=MiEmpresa/CN=facturador/serialNumber=CUIT 20123456789" \
  -out certs/cert.csr
# subir cert.csr en WSASS, descargar cert.pem, guardarlo en ./certs/
```

## Uso

```bash
# Validar sin enviar (Fase 1 funciona; el envío todavía no)
node src/index.js process --input ./input/facturas.xlsx --dry-run

# Reporte de un batch
node src/index.js report --batch-id 1
```

## Formato del Excel

Primera fila = headers. Columnas requeridas: `tipo_comprobante`, `punto_venta`, `concepto`, `doc_tipo`, `doc_nro`, `fecha_cbte`, `imp_neto`, `imp_iva`, `imp_total`, `iva_alicuota_id`. Detalle completo en la spec §5.

## Tests

```bash
npm test
```

## Estructura

```
src/
├── index.js              # Entry point CLI
├── config.js             # Carga de env vars
├── excel/                # reader.js, validator.js
├── arca/                 # client.js, auth.js, voucher.js, bulk.js  (Fase 2+)
├── pdf/                  # generator.js, qr.js                     (Fase 4)
├── db/                   # schema.sql, repository.js
└── utils/                # logger.js, retry.js
```

## Roadmap

1. ✅ Fase 1 — Skeleton
2. ⏳ Fase 2 — Integración ARCA homologación (WSAA + FECompUltimoAutorizado + 1 factura end-to-end)
3. ⏳ Fase 3 — Bulk + persistencia (chunking, reintentos)
4. ⏳ Fase 4 — PDF + QR
5. ⏳ Fase 5 — Robustez (resume, retry, duplicados)
6. ⏳ Fase 6 — Producción
