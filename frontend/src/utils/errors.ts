/**
 * Turns any thrown value into a readable message.
 * Tauri commands reject with a plain string (the Rust `Err(String)`), not an Error.
 */
export function errorMessage(err: unknown, fallback = 'Unknown error'): string {
  if (typeof err === 'string') return err || fallback;
  if (err instanceof Error) return err.message || fallback;
  if (err && typeof err === 'object' && 'message' in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === 'string' && m) return m;
  }
  return fallback;
}
