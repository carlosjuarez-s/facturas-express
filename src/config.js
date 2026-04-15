import 'dotenv/config';
import path from 'node:path';

function required(name) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    throw new Error(`Missing required env var: ${name}`);
  }
  return v;
}

function int(name, def) {
  const v = process.env[name];
  if (v === undefined || v === '') return def;
  const n = Number.parseInt(v, 10);
  if (Number.isNaN(n)) throw new Error(`Env var ${name} must be an integer, got: ${v}`);
  return n;
}

export function loadConfig() {
  const arcaEnv = process.env.ARCA_ENV ?? 'homologation';
  if (!['homologation', 'production'].includes(arcaEnv)) {
    throw new Error(`ARCA_ENV must be 'homologation' or 'production', got: ${arcaEnv}`);
  }

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    arca: {
      env: arcaEnv,
      cuit: required('ARCA_CUIT'),
      razonSocial: process.env.ARCA_RAZON_SOCIAL ?? '',
      puntoVenta: int('ARCA_PUNTO_VENTA', 1),
      certPath: path.resolve(process.env.ARCA_CERT_PATH ?? './certs/cert.pem'),
      keyPath: path.resolve(process.env.ARCA_KEY_PATH ?? './certs/key.pem'),
    },
    db: {
      path: path.resolve(process.env.DB_PATH ?? './data/factura.db'),
    },
    pdf: {
      outputDir: path.resolve(process.env.PDF_OUTPUT_DIR ?? './data/pdfs'),
    },
    runtime: {
      chunkSize: int('CHUNK_SIZE', 50),
      maxParallelChunks: int('MAX_PARALLEL_CHUNKS', 2),
      maxRetries: int('MAX_RETRIES', 3),
      backoffMs: int('BACKOFF_MS', 2000),
    },
    log: {
      level: process.env.LOG_LEVEL ?? 'info',
    },
  };
}
