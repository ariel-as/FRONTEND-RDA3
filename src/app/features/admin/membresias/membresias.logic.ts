import { formatearPrecio } from '../../../core/models/presentacion';

type Fila = Record<string, unknown>;

export const SI_NO: Record<string, string> = { S: 'Sí', N: 'No' };
export const ESTADO_PLAN: Record<string, string> = { A: 'Activo', I: 'Inactivo' };
export const ESTADO_SERVICIO: Record<string, string> = { A: 'Activo', S: 'Suspendido' };
export const TIPO_PLAN: Record<string, string> = { T: 'Por tiempo: diario, mensual, anual', I: 'Por ingresos: tarjeta de 30 ingresos' };

/** Por tiempo se pide duración y unidad; por ingresos, el número de ingresos. */
export const porTiempo = (v: Record<string, unknown>): boolean => v['tipo'] !== 'I';
export const ingresosTexto = (valor: unknown, fila: Fila): string => (fila['tipo'] === 'T' ? 'No aplica' : String(valor ?? 'No aplica'));
export const precioTexto = (valor: unknown, fila: Fila): string => `${formatearPrecio(fila['precioConIva'] ?? valor)} (con IVA)`;
/** Solo servicios internos en los servicios incluidos de un plan. */
export const servicioInterno = (f: Fila): boolean => !f['tipo'] || f['tipo'] === 'I';
