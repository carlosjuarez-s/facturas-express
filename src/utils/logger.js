import pino from 'pino';

let loggerInstance;

export function getLogger(level = process.env.LOG_LEVEL ?? 'info') {
  if (!loggerInstance) {
    const isDev = (process.env.NODE_ENV ?? 'development') !== 'production';
    loggerInstance = pino({
      level,
      ...(isDev
        ? {
            transport: {
              target: 'pino-pretty',
              options: { colorize: true, translateTime: 'SYS:HH:MM:ss' },
            },
          }
        : {}),
    });
  }
  return loggerInstance;
}
