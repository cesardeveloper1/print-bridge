import * as http from 'http';
import { PrinterConfigError, readUserConfig, validatePrinterList, writeUserConfig } from './config-store';
import { listPrinters } from './printers';
import { UI_URL } from './ports';
import { isOriginAllowed } from './allowed-origins';
import { PRINT_BRIDGE_SHARED_TOKEN } from './bridge-token';
import { fileLog } from './file-logger';
import { requiredAutomaticPdfs } from './print-jobs';
import { SETTINGS_PAGE } from './settings-page';

/** UI_URL (http://127.0.0.1:17881) es el origen de la propia página de settings — el navegador
 *  manda Origin en sus POST same-origin y hay que aceptarlo aunque no sea el panel. */
function isSettingsOriginAllowed(origin: string | undefined): boolean {
  if (origin === UI_URL) return true;
  return isOriginAllowed(origin, true);
}

function corsHeaders(origin: string | undefined): Record<string, string> {
  const allowed = isSettingsOriginAllowed(origin);
  return allowed && origin
    ? {
        'Access-Control-Allow-Origin': origin,
        Vary: 'Origin, Access-Control-Request-Private-Network',
      }
    : {};
}

function privateNetworkHeaders(req: http.IncomingMessage, origin: string | undefined): Record<string, string> {
  const isPnaPreflight = req.headers['access-control-request-private-network'] === 'true';
  return isPnaPreflight && isSettingsOriginAllowed(origin)
    ? { 'Access-Control-Allow-Private-Network': 'true' }
    : {};
}

function json(res: http.ServerResponse, code: number, body: unknown, origin?: string) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...corsHeaders(origin),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(body));
}

function html(res: http.ServerResponse, code: number, body: string) {
  res.writeHead(code, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c as Buffer));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function startSettingsServer(
  port: number,
  host: string,
  wsPort: number,
  onConfigSaved?: () => void,
): http.Server {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${host}`);
    const origin = req.headers.origin;

    if (origin && !isSettingsOriginAllowed(origin)) {
      fileLog.error(`settings-server rechazado: origin no permitido "${origin}" (${req.method} ${url.pathname})`);
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Origin no permitido');
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...corsHeaders(origin),
        ...privateNetworkHeaders(req, origin),
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/') {
      const token = JSON.stringify(PRINT_BRIDGE_SHARED_TOKEN).replace(/</g, '\\u003c');
      html(res, 200, SETTINGS_PAGE.replace('__BRIDGE_TOKEN_JSON__', () => token));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      const config = readUserConfig();
      const regularSupported = process.platform === 'win32';
      json(res, 200, {
        ...config,
        wsPort,
        regularSupported,
        automaticPdfTypes: regularSupported ? requiredAutomaticPdfs(config.printers) : [],
        printModes: true,
      }, origin);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/printers') {
      const printers = listPrinters();
      json(res, 200, { printers }, origin);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/config') {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw || '{}') as {
          token?: string;
          printers?: unknown;
          printerName?: string;
          printerType?: string;
          autoTicketType?: string;
          lineWidth?: number;
        };
        if (body.token !== PRINT_BRIDGE_SHARED_TOKEN) {
          fileLog.error('settings-server: POST /api/config rechazado (token inválido)');
          json(res, 401, { ok: false, error: 'No autorizado' }, origin);
          return;
        }
        if (body.printers !== undefined) {
          writeUserConfig({ printers: validatePrinterList(body.printers) });
        } else {
          const config = readUserConfig();
          const primary = {
            ...config.printers[0],
            printerName: typeof body.printerName === 'string' ? body.printerName.trim() || null : null,
            printerType: body.printerType === 'regular' ? 'regular' : 'thermal',
            autoTicketType: body.autoTicketType === 'kitchen' || body.autoTicketType === 'both' ? body.autoTicketType : 'full',
            lineWidth: body.lineWidth === 32 || body.lineWidth === 64 ? body.lineWidth : 48,
          };
          writeUserConfig({ printers: validatePrinterList([primary, ...config.printers.slice(1)]) });
        }
        json(res, 200, { ok: true }, origin);
        onConfigSaved?.();
      } catch (e: unknown) {
        if (e instanceof PrinterConfigError) {
          json(res, 400, { ok: false, error: e.message, printerIndex: e.printerIndex }, origin);
        } else if (e instanceof SyntaxError) {
          json(res, 400, { ok: false, error: 'La configuración no es válida.' }, origin);
        } else {
          fileLog.error(`settings-server: error guardando configuración: ${String(e)}`);
          if (!res.headersSent) {
            json(res, 500, { ok: false, error: 'No se pudo guardar la configuración. Vuelve a intentarlo.' }, origin);
          }
        }
      }
      return;
    }

    res.writeHead(404);
    res.end();
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    server.emit('maxy-settings-error', err);
  });

  server.listen(port, host, () => {
    // eslint-disable-next-line no-console
    console.log(
      `[maxy-print-bridge] Configuración en http://${host}:${port} (elija la impresora aquí)`,
    );
  });

  return server;
}
