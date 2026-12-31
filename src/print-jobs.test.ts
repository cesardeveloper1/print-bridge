import assert from 'node:assert/strict';
import fs = require('node:fs');
import test from 'node:test';
import { PrinterConfigError, readUserConfig, validatePrinterList, writeUserConfig } from './config-store';
import type { PrinterDestination } from './config-store';
import { planPrintJobs, requiredAutomaticPdfs } from './print-jobs';
import { buildTestPrintPayload } from './test-print';
import type { PrintJobMessage } from './types';

const cash: PrinterDestination = {
  id: 'cash',
  printerName: 'Caja',
  printerType: 'thermal',
  autoTicketType: 'full',
  lineWidth: 48,
};
const kitchen: PrinterDestination = {
  ...cash,
  id: 'kitchen',
  printerName: 'Cocina',
  autoTicketType: 'both',
  lineWidth: 32,
};
const message: PrintJobMessage = { type: 'print', version: 1, thermalPrint: buildTestPrintPayload() };

test('a single default is created and legacy settings become the first printer', (context) => {
  let file: string | undefined;
  context.mock.method(fs, 'readFileSync', () => {
    if (file === undefined) throw new Error('No file');
    return file;
  });
  assert.deepEqual(readUserConfig().printers, [{
    id: 'printer-1', printerName: null, printerType: 'thermal', autoTicketType: 'full', lineWidth: 48,
  }]);
  file = JSON.stringify({ ...kitchen, openAtLogin: true, notifyOnSuccess: true });
  const config = readUserConfig();
  assert.deepEqual(config.printers, [{ ...kitchen, id: 'printer-1' }]);
  assert.equal(config.openAtLogin, true);
  assert.equal(config.notifyOnSuccess, true);
});

test('saving printers preserves tray settings and saving tray settings preserves printers', (context) => {
  let file = JSON.stringify({ ...cash, openAtLogin: true, showNotifications: false });
  let temporary = '';
  context.mock.method(fs, 'readFileSync', () => file);
  context.mock.method(fs, 'mkdirSync', () => undefined);
  context.mock.method(fs, 'writeFileSync', (_path: fs.PathOrFileDescriptor, content: string | NodeJS.ArrayBufferView) => {
    temporary = String(content);
  });
  const rename = context.mock.method(fs, 'renameSync', () => { file = temporary; });
  context.mock.method(fs, 'rmSync', () => undefined);
  const namedKitchen = validatePrinterList([{ ...kitchen, displayName: '  Cocina caliente  ' }, cash])[0];
  writeUserConfig({ printers: [namedKitchen, cash] });
  assert.equal(readUserConfig().printerName, 'Cocina');
  assert.equal(readUserConfig().printers[0].displayName, 'Cocina caliente');
  assert.equal(readUserConfig().showNotifications, false);
  writeUserConfig({ notifyOnSuccess: true });
  assert.deepEqual(readUserConfig().printers, [namedKitchen, cash]);
  assert.equal(readUserConfig().notifyOnSuccess, true);
  rename.mock.mockImplementation(() => { throw new Error('Write failed'); });
  assert.throws(() => writeUserConfig({ printers: [cash] }), /Write failed/);
  assert.deepEqual(readUserConfig().printers, [namedKitchen, cash]);
});

test('rejects empty lists, duplicate queues and invalid settings with a card index', () => {
  assert.throws(() => validatePrinterList([]), PrinterConfigError);
  assert.throws(() => validatePrinterList([cash, { ...cash, id: 'other' }]), { printerIndex: 1 });
  assert.throws(() => validatePrinterList([cash, { ...kitchen, lineWidth: 40 }]), { printerIndex: 1 });
  assert.throws(() => validatePrinterList([cash, { ...kitchen, displayName: 12 }]), { printerIndex: 1 });
  assert.deepEqual(validatePrinterList([{ ...cash, displayName: '  ' }, kitchen]), [cash, kitchen]);
  assert.deepEqual(validatePrinterList([cash, kitchen]), [cash, kitchen]);
});

test('automatic dispatch uses the format and paper width of each destination', () => {
  const regular = { ...kitchen, printerType: 'regular' as const };
  const pdfByTicketType = { full: 'complete-pdf', kitchen: 'kitchen-pdf' };
  assert.deepEqual(requiredAutomaticPdfs([cash, regular]), ['full', 'kitchen']);
  const jobs = planPrintJobs({ ...message, mode: 'automatic', pdfByTicketType }, [cash, regular], null);
  assert.deepEqual(jobs.map(({ destination, payload }) => [
    destination.printerName, destination.printerType, destination.lineWidth, payload.ticketType, payload.pdfBase64,
  ]), [
    ['Caja', 'thermal', 48, 'full', 'complete-pdf'],
    ['Cocina', 'regular', 32, 'full', 'complete-pdf'],
    ['Cocina', 'regular', 32, 'kitchen', 'kitchen-pdf'],
  ]);
});

test('manual sends the requested ticket to the first printer and legacy keeps the primary automatic policy', () => {
  const legacy = planPrintJobs(message, [kitchen, cash], null);
  assert.deepEqual(legacy.map((job) => job.payload.ticketType), ['full', 'kitchen']);
  const manual = planPrintJobs({
    ...message, mode: 'manual', thermalPrint: { ...message.thermalPrint, ticketType: 'kitchen' },
  }, [kitchen, cash], null);
  assert.deepEqual(manual.map((job) => [job.destination.id, job.payload.ticketType]), [['kitchen', 'kitchen']]);
});

test('the current system default and the same named printer produce each ticket once', () => {
  const jobs = planPrintJobs(
    { ...message, mode: 'automatic' },
    [cash, { ...kitchen, printerName: null }],
    'Caja',
  );
  assert.deepEqual(jobs.map((job) => [job.destination.id, job.payload.ticketType]), [
    ['cash', 'full'], ['kitchen', 'kitchen'],
  ]);
});
