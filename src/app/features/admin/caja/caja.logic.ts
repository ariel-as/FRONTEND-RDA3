import { formatearPrecio } from '../../../core/models/presentacion';

type Fila = Record<string, unknown>;

export const centavos = (v: unknown): number => Math.round(Number(v || 0) * 100);
export const TIPOS_MOVIMIENTO: Record<string, string> = { ING: 'Ingreso', EGR: 'Gasto', DEV: 'Devolución', COM: 'Comisión' };

/** Fecha de hoy (AAAA-MM-DD) en la zona del gimnasio. */
export const hoyGimnasio = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });

/** Lunes de la semana actual (los cuadres se listan por defecto en la semana actual). */
export function inicioSemana(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString('en-CA');
}

export function diferenciaTexto(dif: unknown): { texto: string; tono: 'cero' | 'faltante' | 'sobrante' } {
  const c = centavos(dif);
  if (c === 0) return { texto: 'Sin diferencia: el efectivo cuadra.', tono: 'cero' };
  return c < 0 ? { texto: `Faltante de ${formatearPrecio(-c / 100)}.`, tono: 'faltante' } : { texto: `Sobrante de ${formatearPrecio(c / 100)}.`, tono: 'sobrante' };
}

/** Diferencia estimada al cerrar: lo contado menos el saldo esperado en caja. */
export const diferenciaEstimada = (contado: unknown, esperado: unknown): number => (centavos(contado) - centavos(esperado)) / 100;

export const turnoAbierto = (c: Fila): boolean => c['efectivoContado'] === null || c['efectivoContado'] === undefined;

/** Resumen estimado del cierre semanal (el servidor calcula el definitivo). */
export function resumenCierreSemanal(turnos: Fila[], desde: string, hasta: string): string[] {
  const suma = (k: string): number => turnos.reduce((a, c) => a + centavos(c[k]), 0) / 100;
  return [
    `Del ${desde} al ${hasta}: ${turnos.length} cuadre(s).`,
    `Efectivo ${formatearPrecio(suma('totalIngresos'))}, transferencias ${formatearPrecio(suma('totalTransf'))}, egresos ${formatearPrecio(suma('totalEgresos'))} (resumen estimado; el servidor calcula el definitivo).`,
    'Después del cierre no se podrá modificar nada de esa semana.',
  ];
}

const num = (v: unknown): number => centavos(v) / 100;

/** Tarjetas del resumen de un turno o cuadre (las devoluciones por transferencia se restan aparte del efectivo). */
export function resumenTurno(t: Fila): [string, number][] {
  return [
    ['Saldo inicial', num(t['saldoInicial'])],
    ['Efectivo recibido', num(t['totalIngresos'])],
    ['Transferencias recibidas', num(t['totalTransf'])],
    ['Devoluciones por transferencia', num(t['devolucionesTransf'])],
    ['Transferencias netas', (centavos(t['totalTransf']) - centavos(t['devolucionesTransf'])) / 100],
    ['Egresos', num(t['totalEgresos'])],
    ['Saldo esperado en caja', num(t['saldoFinal'])],
  ];
}

export const NOTA_DEVOLUCIONES_TRANSF = 'Las devoluciones por transferencia no salen del efectivo; se devuelven por el banco.';

/** Devoluciones y egresos restan: se muestran con signo negativo. */
export const movimientoNegativo = (m: Fila): boolean => m['tipo'] === 'DEV' || m['tipo'] === 'EGR';

export const metodoMovimiento = (m: Fila): string => (m['metodoPago'] === 'TR' ? 'Transferencia' : 'Efectivo');

export function montoMovimiento(m: Fila): string {
  const c = Math.abs(centavos(m['monto']));
  return movimientoNegativo(m) && c > 0 ? `−${formatearPrecio(c / 100)}` : formatearPrecio(c / 100);
}

export function conceptoMovimiento(m: Fila): string {
  const concepto = String(m['concepto'] ?? '').trim();
  return concepto ? `${concepto} (${metodoMovimiento(m)})` : metodoMovimiento(m);
}
