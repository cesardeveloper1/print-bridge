import * as fs from 'fs';
import * as http from 'http';
import * as https from 'https';

export interface DownloadOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  label?: string;
}

const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

/** Descarga una URL a disco siguiendo redirecciones HTTP, sin bufferizar el archivo. */
export function downloadWithRedirects(
  url: string,
  dest: string,
  options: DownloadOptions = {},
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 30000;
  const maxRedirects = options.maxRedirects ?? 5;
  const label = options.label ?? 'archivo';

  return new Promise((resolve, reject) => {
    let settled = false;

    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const attempt = (currentUrl: string, redirectsLeft: number): void => {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        fail(new Error(`URL inválida al descargar ${label}: ${currentUrl}`));
        return;
      }

      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        fail(new Error(`Protocolo no soportado al descargar ${label}: ${parsed.protocol}`));
        return;
      }

      const mod = parsed.protocol === 'https:' ? https : http;
      const req = mod.get(currentUrl, (res) => {
        const status = res.statusCode ?? 0;

        if (REDIRECT_CODES.has(status) && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            fail(new Error(`Demasiadas redirecciones al descargar ${label}`));
            return;
          }
          const nextUrl = new URL(res.headers.location, currentUrl).toString();
          attempt(nextUrl, redirectsLeft - 1);
          return;
        }

        if (status !== 200) {
          res.resume();
          fail(new Error(`Descarga de ${label} falló con código ${status}`));
          return;
        }

        const file = fs.createWriteStream(dest);
        const cleanup = (): void => {
          try { fs.unlinkSync(dest); } catch { /* destino ya borrado */ }
        };

        res.on('error', (err) => {
          file.destroy();
          cleanup();
          fail(err);
        });
        file.on('error', (err) => {
          res.destroy();
          cleanup();
          fail(err);
        });
        file.on('finish', () => {
          file.close(() => {
            if (settled) return;
            settled = true;
            resolve();
          });
        });
        res.pipe(file);
      });

      req.on('error', fail);
      req.setTimeout(timeoutMs, () => {
        req.destroy(new Error(`Timeout de ${timeoutMs} ms descargando ${label}`));
      });
    };

    attempt(url, maxRedirects);
  });
}
