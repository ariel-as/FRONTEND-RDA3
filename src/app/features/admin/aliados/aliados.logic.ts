import { formatearPrecio } from '../../../core/models/presentacion';

type Fila = Record<string, unknown>;

export const nombreAliado = (c: Fila): string => String((c['aliado'] as Fila | undefined)?.['nombre'] || c['nombre'] || c['profesionalAliadoId'] || c['cedula'] || '');
export function metodoTexto(c: Fila): string {
  const m = c['metodoPagoId'] || c['metodoPago'];
  if (m === 'TR') return `Transferencia ${c['referencia'] || ''}`.trim();
  return m ? 'Efectivo' : '';
}
export const estadoComision = (c: Fila): string => String(c['estado'] || (c['fechaCobro'] ? 'Pagado' : 'Pendiente'));
export const montoTexto = (c: Fila): string => formatearPrecio(c['monto']);

/** validarExtra del cobro: rango y referencia obligatoria con transferencia. */
export function errorCobro(v: Record<string, unknown>): string | null {
  if (v['fechaDesde'] && v['fechaHasta'] && String(v['fechaDesde']) > String(v['fechaHasta'])) return 'La fecha inicial debe ser anterior a la final.';
  if (v['metodoPago'] === 'TR' && !String(v['referencia'] || '').trim()) return 'Con transferencia, escribe la referencia.';
  return null;
}

export function cuerpoCobro(v: Record<string, unknown>): Record<string, unknown> {
  const ref = String(v['referencia'] || '').trim();
  return { fechaDesde: v['fechaDesde'], fechaHasta: v['fechaHasta'], monto: Number(v['monto']), metodoPago: v['metodoPago'], ...(ref ? { referencia: ref } : {}) };
}

export function errorFiltrosComision(desde: string, hasta: string, cedula: string): string {
  if (desde && hasta && desde > hasta) return 'La fecha inicial debe ser anterior a la final.';
  if (cedula && !/^\d{10}$/.test(cedula)) return 'La cédula tiene 10 dígitos.';
  return '';
}
