type Fila = Record<string, unknown>;

export type AccionPedido = 'reportar' | 'convertir' | 'entregar' | 'cancelar';

export const PAGOS_PEDIDO: Record<string, string> = { EF: 'Efectivo', TR: 'Transferencia' };
export const PATRON_REF_PEDIDO = '^(?:[A-Za-z0-9]|-){4,30}$';

/**
 * Acciones que corresponden al estado del pedido (P pendiente, R pago reportado, C pagado, E entregado, X cancelado).
 * Solo quien puede gestionar pedidos las ve.
 */
export function accionesDePedido(p: Fila, puedeGestionar: boolean): AccionPedido[] {
  if (!puedeGestionar) return [];
  const acciones: AccionPedido[] = [];
  if (p['estado'] === 'P' && p['metodoPago'] === 'TR') acciones.push('reportar');
  if (p['estado'] === 'P' && p['metodoPago'] !== 'TR') acciones.push('convertir');
  if (p['estado'] === 'R') acciones.push('convertir');
  if (p['estado'] === 'C') acciones.push('entregar');
  if (p['estado'] === 'P' || p['estado'] === 'R') acciones.push('cancelar');
  return acciones;
}

/** Número de la venta creada al convertir el pedido (el servidor la devuelve con distintas formas). */
export function ventaIdDe(respuesta: unknown): string | number | null {
  const r = ((respuesta as { data?: Fila } | null)?.data ?? respuesta ?? {}) as Fila;
  const id = r['ventaId'] ?? (r['venta'] as Fila | undefined)?.['id'] ?? (r['ventas'] as Fila | undefined)?.['id'];
  return id === undefined || id === null || id === '' ? null : (id as string | number);
}

export function detallesDePedido(p: Fila): Fila[] {
  return Array.isArray(p['detalles']) ? (p['detalles'] as Fila[]) : [];
}

export const unidadesDePedido = (p: Fila): number => detallesDePedido(p).reduce((a, d) => a + Number(d['cantidad'] || 0), 0);
