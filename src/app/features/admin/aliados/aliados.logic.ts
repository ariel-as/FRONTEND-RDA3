import { lista } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';

type Fila = Record<string, unknown>;

/**
 * Filas de la tabla de comisiones. La API responde agrupado por aliado
 * (`{ desde, hasta, aliados: [{ cedula, nombre, pagados: [...], pendientes: [...] }] }`): se aplana en una fila por periodo.
 * Si ya llega una lista plana, se usa tal cual.
 */
export function filasComisiones(r: unknown): Fila[] {
  const aliados = (r as { aliados?: unknown } | null)?.aliados;
  if (!Array.isArray(aliados)) return lista<Fila>(r as never);
  return (aliados as Fila[]).flatMap((a) => {
    const aliado = { cedula: a['cedula'], nombre: a['nombre'] };
    const pagados = ((a['pagados'] as Fila[] | undefined) ?? []).map((p) => ({ ...aliado, ...p, estado: 'Pagado' }));
    const pendientes = ((a['pendientes'] as Fila[] | undefined) ?? []).map((p) => ({ ...aliado, fechaDesde: p['desde'], fechaHasta: p['hasta'], monto: p['montoSugerido'], estado: 'Pendiente' }));
    return [...pagados, ...pendientes];
  });
}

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
