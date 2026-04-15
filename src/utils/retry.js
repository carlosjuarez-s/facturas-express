const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Retry an async function with exponential backoff.
 * Delays (ms) default to: 2000, 5000, 15000.
 *
 * @param {() => Promise<T>} fn - async function to invoke
 * @param {object} opts
 * @param {number} [opts.maxAttempts=3]
 * @param {number[]} [opts.delays=[2000, 5000, 15000]]
 * @param {(err: unknown) => boolean} [opts.shouldRetry] - return false to stop retrying immediately
 * @param {(info: {attempt: number, error: unknown, nextDelayMs: number}) => void} [opts.onRetry]
 * @returns {Promise<T>}
 */
export async function retry(fn, opts = {}) {
  const {
    maxAttempts = 3,
    delays = [2000, 5000, 15000],
    shouldRetry = () => true,
    onRetry,
  } = opts;

  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts || !shouldRetry(err)) throw err;
      const delay = delays[Math.min(attempt - 1, delays.length - 1)];
      if (onRetry) onRetry({ attempt, error: err, nextDelayMs: delay });
      await sleep(delay);
    }
  }
  throw lastErr;
}
