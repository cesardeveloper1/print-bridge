import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { randomUUID } from 'crypto';
import { getDefaultPrinterName } from './printers';

export interface PrinterSettings {
  /** Nombre exacto de la impresora en Windows, o null para usar la predeterminada del sistema */
  printerName: string | null;
  /** thermal = impresora térmica ESC/POS (default); regular = láser/inkjet vía PDF */
  printerType: 'thermal' | 'regular';
  /** Qué ticket imprimir automáticamente: full, kitchen o both (default: 'full') */
  autoTicketType?: 'full' | 'kitchen' | 'both';
  /** Ancho de línea en caracteres según el ancho del papel: 32 = 58mm, 48 = 80mm, 64 = 112mm (default: 48) */
  lineWidth?: 32 | 48 | 64;
}

export interface PrinterDestination extends Required<PrinterSettings> {
  id: string;
  displayName?: string;
}

export interface BridgeUserConfig extends PrinterSettings {
  printers: PrinterDestination[];
  /** Persistido; sincronizado con app.setLoginItemSettings en Electron */
  openAtLogin?: boolean;
  /** Master switch de notificaciones nativas */
  showNotifications?: boolean;
  /** Toast al imprimir OK (default false — menos ruido en caja) */
  notifyOnSuccess?: boolean;
  /** Toast en error de impresión (default true) */
  notifyOnError?: boolean;
}

export function configDir(): string {
  if (process.platform === 'win32' && process.env.APPDATA) {
    return path.join(process.env.APPDATA, 'MaxyPrintBridge');
  }
  return path.join(os.homedir(), '.maxy-print-bridge');
}

export function configFilePath(): string {
  return path.join(configDir(), 'config.json');
}

function normalizePrinter(printer: Partial<PrinterDestination>, id: string): PrinterDestination {
  const displayName = typeof printer.displayName === 'string' ? printer.displayName.trim() : '';
  return {
    id,
    ...(displayName ? { displayName } : {}),
    printerName: typeof printer.printerName === 'string' ? printer.printerName.trim() || null : null,
    printerType: printer.printerType === 'regular' ? 'regular' : 'thermal',
    autoTicketType: printer.autoTicketType === 'kitchen' || printer.autoTicketType === 'both'
      ? printer.autoTicketType : 'full',
    lineWidth: printer.lineWidth === 32 || printer.lineWidth === 64 ? printer.lineWidth : 48,
  };
}

export function printerQueueKey(name: string): string {
  return process.platform === 'win32' ? name.toLowerCase() : name;
}

export class PrinterConfigError extends Error {
  constructor(message: string, readonly printerIndex?: number) {
    super(message);
  }
}

export function validatePrinterList(input: unknown): PrinterDestination[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new PrinterConfigError('Agrega al menos una impresora.');
  }
  const ids = new Set<string>();
  const queues = new Set<string>();
  const defaultName = input.some((printer) => printer?.printerName === null)
    ? getDefaultPrinterName()
    : null;

  return input.map((printer: Partial<PrinterDestination> | null, index) => {
    if (!printer || typeof printer.id !== 'string' || !printer.id.trim() || ids.has(printer.id)
      || (printer.displayName !== undefined && typeof printer.displayName !== 'string')
      || (printer.printerName !== null && (typeof printer.printerName !== 'string' || !printer.printerName.trim()))
      || (printer.printerType !== 'thermal' && printer.printerType !== 'regular')
      || (printer.autoTicketType !== 'full' && printer.autoTicketType !== 'kitchen' && printer.autoTicketType !== 'both')
      || (printer.lineWidth !== 32 && printer.lineWidth !== 48 && printer.lineWidth !== 64)) {
      throw new PrinterConfigError('Revisa los ajustes de esta impresora.', index);
    }
    if (printer.printerType === 'regular' && process.platform !== 'win32') {
      throw new PrinterConfigError('Láser / Inkjet está disponible en Windows.', index);
    }
    const destination = normalizePrinter(printer, printer.id);
    const name = destination.printerName ?? defaultName;
    const queue = name === null ? null : printerQueueKey(name);
    if (queues.has(queue ?? '')) {
      throw new PrinterConfigError('Esta impresora ya está en la lista.', index);
    }
    ids.add(destination.id);
    queues.add(queue ?? '');
    return destination;
  });
}

export function readUserConfig(): BridgeUserConfig {
  let stored: Partial<BridgeUserConfig> = {};
  try {
    stored = JSON.parse(fs.readFileSync(configFilePath(), 'utf8')) ?? {};
  } catch {
    // A fresh installation starts with the system's default printer.
  }
  const printers = Array.isArray(stored.printers) && stored.printers.length
    ? stored.printers.map((printer, index) => normalizePrinter(printer ?? {}, printer?.id || `printer-${index + 1}`))
    : [normalizePrinter(stored, 'printer-1')];
  const { id: _id, displayName: _displayName, ...primary } = printers[0];
  return {
    ...primary,
    printers,
    openAtLogin: stored.openAtLogin ?? false,
    showNotifications: stored.showNotifications ?? true,
    notifyOnSuccess: stored.notifyOnSuccess ?? false,
    notifyOnError: stored.notifyOnError ?? true,
  };
}

export function writeUserConfig(update: Partial<BridgeUserConfig>): void {
  const existing = readUserConfig();
  const merged = { ...existing, ...update };
  const printers = update.printers ?? [
    normalizePrinter({ ...existing.printers[0], ...merged }, existing.printers[0].id),
    ...existing.printers.slice(1),
  ];
  const { id: _id, displayName: _displayName, ...primary } = printers[0];
  const file = configFilePath();
  const temporaryFile = `${file}.${randomUUID()}.tmp`;
  fs.mkdirSync(configDir(), { recursive: true });
  try {
    fs.writeFileSync(temporaryFile, JSON.stringify({ ...merged, ...primary, printers }, null, 2), 'utf8');
    fs.renameSync(temporaryFile, file);
  } finally {
    fs.rmSync(temporaryFile, { force: true });
  }
}
