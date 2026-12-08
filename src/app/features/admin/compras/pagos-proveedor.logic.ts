import { Cuerpo } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { EstadoVista } from '../../../shared/estados';
import { fechaLocal } from '../../../shared/etiquetas';

export type MetodoPagoProveedor = 'TR' | 'EF';

const num = (x: unknown): number => Number(x) || 0;
const centavos = (x: number): number => Math.round(x * 100);

const ESTADOS_PAGO: Record<string, EstadoVista> = {
  N: { texto: 'Por pagar', variante: 'advertencia', icono: 'exclamation-triangle-fill' },
  P: { texto: 'Pagada en parte', variante: 'info', icono: 'info-circle-fill' },
  C: { texto: 'Pagada', variante: 'exito', icono: 'check-circle-fill' },
};
export const VENCIDA: EstadoVista = { texto: 'Vencida', variante: 'error', icono: 'x-circle-fill' };

/** Insignia del estado de pago: `null` si la orden aún no tiene recepción. */
export function vistaPago(fila: Registro): EstadoVista | null {
  const codigo = fila['estadoPago'];
  if (codigo === null || codigo === undefined || codigo === '') return null;
  return ESTADOS_PAGO[String(codigo)] ?? { texto: String(fila['estadoPagoNombre'] ?? codigo), variante: 'neutro', icono: 'dash-circle-fill' };
}

export const estaVencida = (fila: Registro): boolean => fila['vencida'] === true || fila['vencida'] === 'S';
export const saldoDe = (fila: Registro): number => num(fila['saldo']);
export const puedePagar = (fila: Registro): boolean => saldoDe(fila) > 0;
export const tienePagos = (fila: Registro): boolean => num(fila['totalPagado']) > 0;
/** `YYYY-MM-DD` → `dd/mm/aaaa` sin pasar por la zona horaria. */
export function fechaCorta(valor: unknown): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor ?? '').trim());
  return m ? `${m[3]}/${m[2]}/${m[1]}` : valor ? fechaLocal(valor) : '—';
}
export const fechaLimite = (fila: Registro): string => fechaCorta(fila['fechaVencPago']);

export interface ValoresPago {
  monto: string | number | null;
  metodoPago: MetodoPagoProveedor;
  referencia: string;
  observacion: string;
}

export interface ErroresPago {
  monto?: string;
  referencia?: string;
  observacion?: string;
}

/**
 * Validaciones del diálogo «Registrar pago». `efectivo` es lo disponible en caja (null si no hay turno abierto).
 * Los montos se comparan en centavos para no fallar por decimales.
 */
export function erroresPago(v: ValoresPago, saldo: number, efectivo: number | null): ErroresPago {
  const e: ErroresPago = {};
  const texto = String(v.monto ?? '').trim();
  const monto = Number(texto);
  if (!texto) e.monto = 'Escribe el monto a pagar.';
  else if (!Number.isFinite(monto) || monto <= 0) e.monto = 'El monto debe ser mayor que cero.';
  else if (!/^\d+(\.\d{1,2})?$/.test(texto)) e.monto = 'Usa como máximo dos decimales.';
  else if (centavos(monto) > centavos(saldo)) e.monto = `El monto no puede superar el saldo pendiente (${formatearPrecio(saldo)}).`;
  else if (v.metodoPago === 'EF' && efectivo !== null && centavos(monto) > centavos(efectivo)) e.monto = `En caja solo hay ${formatearPrecio(efectivo)} en efectivo.`;
  const ref = v.referencia.trim();
  if (v.metodoPago === 'TR' && !ref) e.referencia = 'Escribe la referencia de la transferencia.';
  else if (ref.length > 60) e.referencia = 'La referencia admite hasta 60 caracteres.';
  if (v.observacion.trim().length > 200) e.observacion = 'La observación admite hasta 200 caracteres.';
  return e;
}

/** Cuerpo exacto de `POST /admin/compras/:id/pagos`. */
export function cuerpoPago(v: ValoresPago): Cuerpo {
  const texto = String(v.monto ?? '').trim();
  const ref = v.referencia.trim();
  const obs = v.observacion.trim();
  return {
    monto: Number(texto),
    metodoPago: v.metodoPago,
    ...(v.metodoPago === 'TR' && ref ? { referencia: ref } : {}),
    ...(obs ? { observacion: obs } : {}),
  };
}

export const nombreMetodo = (m: unknown): string => (m === 'EF' ? 'efectivo' : m === 'TR' ? 'transferencia' : String(m ?? ''));

export interface TotalesCxp {
  total: number;
  vencido: number;
  pendientes: number;
}

/** Tarjetas de «Cuentas por pagar»: el backend no trae totales, se suman en el front. */
export function totalesCxp(filas: Registro[]): TotalesCxp {
  const conSaldo = filas.filter((f) => saldoDe(f) > 0);
  const suma = (fs: Registro[]) => centavos(fs.reduce((t, f) => t + saldoDe(f), 0)) / 100;
  return { total: suma(conSaldo), vencido: suma(conSaldo.filter(estaVencida)), pendientes: conSaldo.length };
}

/** Sección «Pagos» del detalle: resumen y una línea por pago. */
export function seccionPagos(r: Registro | null | undefined): Registro {
  const resumen = ((r?.['resumen'] as Registro | undefined) ?? {}) as Registro;
  const pagos = ((r?.['pagos'] as Registro[] | undefined) ?? []) as Registro[];
  return {
    recibido: formatearPrecio(resumen['valorRecibido']),
    notasDeCredito: formatearPrecio(resumen['notasCredito']),
    pagado: formatearPrecio(resumen['totalPagado']),
    saldo: formatearPrecio(resumen['saldo']),
    fechaLimite: fechaCorta(resumen['fechaVencPago']),
    ...(resumen['estadoPagoNombre'] ? { situacionDelPago: `${resumen['estadoPagoNombre']}${estaVencida(resumen) ? ' (vencida)' : ''}` } : {}),
    pagosRegistrados: pagos.length
      ? pagos.map((p) => {
          const emp = p['empleado'];
          const quien = emp && typeof emp === 'object' ? ((emp as Registro)['nombre'] ?? '') : (emp ?? '');
          return [fechaLocal(p['fecha']), formatearPrecio(p['monto']), nombreMetodo(p['metodoPago']), p['referencia'], quien].filter(Boolean).join(' · ');
        }).join(' | ')
      : 'Sin pagos',
  };
}
