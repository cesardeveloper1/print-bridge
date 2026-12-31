import { printerQueueKey, type PrinterDestination } from './config-store';
import type { PrintJobMessage, PrintTicketType, ThermalPrintPayload } from './types';

export function automaticTicketTypes(destination: PrinterDestination): PrintTicketType[] {
  if (destination.autoTicketType === 'both') return ['full', 'kitchen'];
  return [destination.autoTicketType];
}

export function requiredAutomaticPdfs(destinations: PrinterDestination[]): PrintTicketType[] {
  return [...new Set(destinations
    .filter((destination) => destination.printerType === 'regular')
    .flatMap(automaticTicketTypes))];
}

export function planPrintJobs(
  message: PrintJobMessage,
  destinations: PrinterDestination[],
  defaultName: string | null,
): Array<{ destination: PrinterDestination; payload: ThermalPrintPayload & { ticketType: PrintTicketType } }> {
  const scheduled = new Set<string>();
  const selected = message.mode === 'automatic' ? destinations : destinations.slice(0, 1);
  return selected.flatMap((destination) => {
    const ticketTypes = message.mode === 'manual'
      ? [message.thermalPrint.ticketType ?? 'full']
      : automaticTicketTypes(destination);
    return ticketTypes.flatMap((ticketType) => {
      const name = destination.printerName ?? defaultName;
      const key = JSON.stringify([name && printerQueueKey(name), ticketType]);
      if (scheduled.has(key)) return [];
      scheduled.add(key);
      const pdfBase64 = message.mode === 'automatic'
        ? message.pdfByTicketType?.[ticketType]
        : message.thermalPrint.pdfBase64;
      return [{ destination, payload: { ...message.thermalPrint, ticketType, pdfBase64 } }];
    });
  });
}
