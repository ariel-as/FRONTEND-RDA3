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

export interface DatoResumen {
  etiqueta: string;
  valor: number;
  nota?: string;
  destacado?: boolean;
}

/** Fila «Efectivo (cajón)»: lo que debe haber físicamente en la caja. */
export function resumenEfectivo(t: Fila): DatoResumen[] {
  return [
    { etiqueta: 'Saldo inicial', valor: num(t['saldoInicial']) },
    { etiqueta: 'Efectivo recibido', valor: num(t['totalIngresos']) },
    { etiqueta: 'Egresos', valor: num(t['totalEgresos']), nota: 'gastos y devoluciones en efectivo' },
    { etiqueta: 'Saldo esperado en caja', valor: num(t['saldoFinal']), destacado: true },
  ];
}

/** Fila «Transferencias (banco)»: no afectan el efectivo del cajón. */
export function resumenTransferencias(t: Fila): DatoResumen[] {
  return [
    { etiqueta: 'Recibidas', valor: num(t['totalTransf']) },
    { etiqueta: 'Devueltas', valor: num(t['devolucionesTransf']) },
    { etiqueta: 'Netas', valor: (centavos(t['totalTransf']) - centavos(t['devolucionesTransf'])) / 100 },
  ];
}

/** Separa las tarjetas comunes del dato principal (el destacado) para pintarlo aparte. */
export function separarResumen(datos: DatoResumen[]): { tarjetas: DatoResumen[]; principal: DatoResumen | null } {
  return { tarjetas: datos.filter((d) => !d.destacado), principal: datos.find((d) => d.destacado) ?? null };
}

export const NOTA_TRANSFERENCIAS = 'No afectan el efectivo del cajón.';

/** Devoluciones y egresos restan: se muestran con signo negativo. */
export const movimientoNegativo = (m: Fila): boolean => m['tipo'] === 'DEV' || m['tipo'] === 'EGR';

/** Devolución hecha por el banco (no sale del cajón). */
export const devolucionPorBanco = (m: Fila): boolean => m['tipo'] === 'DEV' && m['metodoPago'] === 'TR';

const instante = (m: Fila): number => {
  const t = m['fecha'] ? new Date(String(m['fecha'])).getTime() : NaN;
  return Number.isNaN(t) ? -Infinity : t;
};

/** Movimientos del más reciente al más antiguo (empate: el de mayor id primero). */
export function movimientosOrdenados(t: Fila): Fila[] {
  const lista = Array.isArray(t['movimientos']) ? (t['movimientos'] as Fila[]) : [];
  return [...lista].sort((a, b) => instante(b) - instante(a) || Number(b['id'] ?? 0) - Number(a['id'] ?? 0));
}

export const metodoMovimiento = (m: Fila): string => (m['metodoPago'] === 'TR' ? 'Transferencia' : 'Efectivo');

export function montoMovimiento(m: Fila): string {
  const c = Math.abs(centavos(m['monto']));
  if (c === 0) return formatearPrecio(0);
  return `${movimientoNegativo(m) ? '−' : '+'}${formatearPrecio(c / 100)}`;
}

export function conceptoMovimiento(m: Fila): string {
  const concepto = String(m['concepto'] ?? '').trim();
  return concepto ? `${concepto} (${metodoMovimiento(m)})` : metodoMovimiento(m);
}
