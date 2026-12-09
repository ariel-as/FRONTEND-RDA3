import { formatearPrecio } from '../../../core/models/presentacion';

type Fila = Record<string, unknown>;

export const SI_NO: Record<string, string> = { S: 'Sí', N: 'No' };
export const ESTADO_PLAN: Record<string, string> = { A: 'Activo', I: 'Inactivo' };
export const ESTADO_SERVICIO: Record<string, string> = { A: 'Activo', S: 'Suspendido' };
export const TIPO_PLAN: Record<string, string> = { T: 'Por tiempo: diario, mensual, anual', I: 'Por ingresos: tarjeta de 30 ingresos' };

/** Por tiempo se pide duración y unidad; por ingresos, el número de ingresos. */
export const porTiempo = (v: Record<string, unknown>): boolean => v['tipo'] !== 'I';
export const ingresosTexto = (valor: unknown, fila: Fila): string => (fila['tipo'] === 'T' ? 'No aplica' : String(valor ?? 'No aplica'));
export const pagaIva = (fila: Fila): boolean => fila['pagaIva'] === 'S' || fila['pagaIva'] === true;
export const precioTexto = (valor: unknown, fila: Fila): string => (pagaIva(fila) ? `${formatearPrecio(fila['precioConIva'] ?? valor)} (con IVA)` : formatearPrecio(valor));
export const tipoTexto = (valor: unknown): string => ({ T: 'Por tiempo', I: 'Por ingresos' })[String(valor ?? '')] ?? String(valor ?? '');
export const siNoTexto = (valor: unknown): string => (valor === 'S' || valor === true ? 'Sí' : valor === 'N' || valor === false ? 'No' : '');

/** «1 mes», «3 meses», «30 días»; no aplica en planes por ingresos. */
export function duracionTexto(valor: unknown, fila: Fila): string {
  if (fila['tipo'] === 'I') return 'No aplica';
  const n = Number(valor);
  if (valor === null || valor === undefined || valor === '' || !Number.isFinite(n)) return '';
  const meses = fila['unidadDuracion'] === 'M';
  return `${n} ${meses ? (n === 1 ? 'mes' : 'meses') : n === 1 ? 'día' : 'días'}`;
}

const aSiNo = (v: unknown): unknown => (v === true ? 'S' : v === false ? 'N' : v);

/** Las filas de `/admin/membresias` usan otros nombres que la tabla: se llevan a los de la meta. */
export function normalizarPlan(f: Fila): Fila {
  const iva = f['porcentajeIva'];
  return {
    ...f,
    numPersonas: f['numPersonas'] ?? f['personas'],
    pagaIva: f['pagaIva'] !== undefined ? aSiNo(f['pagaIva']) : iva !== undefined && iva !== null ? (Number(iva) > 0 ? 'S' : 'N') : undefined,
    publicarWeb: aSiNo(f['publicarWeb']),
  };
}

/** Acepta lista, `{ data }` o página y devuelve la misma forma con las filas normalizadas. */
export function normalizarPlanes(res: unknown): unknown {
  if (Array.isArray(res)) return res.map((f) => normalizarPlan(f as Fila));
  const r = res as { data?: unknown } | null;
  if (r && Array.isArray(r.data)) return { ...r, data: r.data.map((f) => normalizarPlan(f as Fila)) };
  return res;
}
/** Solo servicios internos en los servicios incluidos de un plan. */
export const servicioInterno = (f: Fila): boolean => !f['tipo'] || f['tipo'] === 'I';
