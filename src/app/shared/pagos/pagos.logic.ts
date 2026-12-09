import { PagoCobro } from '../../core/models/dominio.models';

export type MetodoPagos = 'EF' | 'TR' | 'AM';

export interface NotaConSaldo {
  id: number | string;
  numComprobante?: string;
  saldo: number | string;
  estado?: string;
}

export interface EstadoPagos {
  total: number;
  metodo: MetodoPagos;
  montoEf: string;
  montoTr: string;
  referencia: string;
  nota: NotaConSaldo | null;
  montoNc: string;
}

export interface ErrorPagos {
  campo: 'nc' | 'ef' | 'tr' | 'ref';
  mensaje: string;
}

export const PATRON_REFERENCIA = /^(?:[A-Za-z0-9]|-){4,30}$/;
export const centavos = (valor: unknown): number => Math.round(Number(valor || 0) * 100);

/** Centavos que cubre la nota elegida (0 si no hay nota). */
export const centavosNota = (e: EstadoPagos): number => (e.nota ? centavos(e.montoNc) : 0);
export const restante = (e: EstadoPagos): number => Math.max(0, centavos(e.total) - centavosNota(e));
/** Si la nota cubre todo el total no se pide efectivo ni transferencia. */
export const cubreNota = (e: EstadoPagos): boolean => Boolean(e.nota) && restante(e) === 0;

/** Diferencia en centavos entre el total y lo que se va a pagar (0 = cuadra). */
export function diferencia(e: EstadoPagos): number {
  if (cubreNota(e)) return centavos(e.total) - centavosNota(e);
  const suma = centavosNota(e) + (e.metodo !== 'TR' ? centavos(e.montoEf) : 0) + (e.metodo !== 'EF' ? centavos(e.montoTr) : 0);
  return centavos(e.total) - suma;
}

const dinero = (c: number): string => `$${(c / 100).toFixed(2)}`;

/** Texto del estado del cobro; nunca depende solo del color. */
export function textoEstado(difCentavos: number): { texto: string; tipo: 'exito' | 'error' } {
  if (difCentavos === 0) return { texto: 'Los montos cuadran con el total.', tipo: 'exito' };
  if (difCentavos > 0) return { texto: `Falta ${dinero(difCentavos)} para llegar al total.`, tipo: 'error' };
  return { texto: `Sobran ${dinero(-difCentavos)}: el pago debe ser exacto.`, tipo: 'error' };
}

/** Monto sugerido de la nota: el menor entre su saldo y el total. */
export const montoNotaSugerido = (nota: NotaConSaldo, total: number): string => (Math.min(centavos(nota.saldo), centavos(total)) / 100).toFixed(2);

/** Valida los campos activos y que la suma sea exacta (devuelve el primer error o null). */
export function validar(e: EstadoPagos): ErrorPagos | null {
  const sinResto = cubreNota(e);
  if (e.nota) {
    if (!(centavos(e.montoNc) > 0)) return { campo: 'nc', mensaje: 'Este campo es obligatorio.' };
    if (centavosNota(e) > centavos(e.nota.saldo)) return { campo: 'nc', mensaje: `La nota tiene un saldo de ${dinero(centavos(e.nota.saldo))}.` };
    if (centavosNota(e) > centavos(e.total)) return { campo: 'nc', mensaje: 'El monto de la nota no puede pasar del total.' };
  }
  if (!sinResto) {
    if (e.metodo !== 'TR' && !(centavos(e.montoEf) > 0)) return { campo: 'ef', mensaje: 'Este campo es obligatorio.' };
    if (e.metodo !== 'EF') {
      if (!(centavos(e.montoTr) > 0)) return { campo: 'tr', mensaje: 'Este campo es obligatorio.' };
      if (!e.referencia.trim()) return { campo: 'ref', mensaje: 'Este campo es obligatorio.' };
      if (!PATRON_REFERENCIA.test(e.referencia.trim())) return { campo: 'ref', mensaje: 'La referencia debe tener 4 a 30 letras, números o guion.' };
    }
  }
  const dif = diferencia(e);
  if (dif !== 0) return { campo: e.metodo === 'TR' ? 'tr' : 'ef', mensaje: textoEstado(dif).texto };
  return null;
}

/** Arma `[{ metodoPago, monto, referencia?, notaCreditoId? }]` con la misma forma de la referencia. */
export function armarPagos(e: EstadoPagos): PagoCobro[] {
  const pagos: PagoCobro[] = [];
  if (e.nota && centavosNota(e) > 0) pagos.push({ metodoPago: 'NC', notaCreditoId: Number(e.nota.id), monto: centavosNota(e) / 100 });
  if (cubreNota(e)) return pagos;
  if (e.metodo !== 'TR') pagos.push({ metodoPago: 'EF', monto: centavos(e.montoEf) / 100 });
  if (e.metodo !== 'EF') pagos.push({ metodoPago: 'TR', monto: centavos(e.montoTr) / 100, referencia: e.referencia.trim() });
  return pagos;
}

/** Si el servidor responde «El pago debe ser exactamente el total: X», devuelve ese total. */
export function totalDesdeError(mensaje: string | undefined): number | null {
  const m = /total:\s*(\d+(?:\.\d+)?)/i.exec(mensaje ?? '');
  return m ? Number(m[1]) : null;
}

/** Vuelto en centavos: lo recibido menos el efectivo a cobrar (0 si no lo supera o falta algún dato). Solo se muestra, no se envía. */
export function vueltoCentavos(recibido: string, montoEf: string): number {
  const r = centavos(Number(recibido));
  const e = centavos(Number(montoEf));
  return recibido.trim() && e > 0 && r > e ? r - e : 0;
}
