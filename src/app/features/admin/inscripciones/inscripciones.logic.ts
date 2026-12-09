import { formatearPrecio } from '../../../core/models/presentacion';
import { PagoCobro } from '../../../core/models/dominio.models';

type Fila = Record<string, unknown>;

export const CEDULA = '^[0-9]{10}$';
export const esCedula = (v: string): boolean => new RegExp(CEDULA).test(v.trim());

/** Precio del plan con IVA (el servidor puede indicar otro total si hay promoción o cambio de IVA). */
export function precioPlan(planes: Fila[], id: unknown): number {
  const p = planes.find((x) => String(x['id']) === String(id));
  return Number(p?.['precioConIva'] ?? p?.['precio'] ?? 0);
}

export const opcionesPlanes = (planes: Fila[]): { valor: string; texto: string }[] =>
  planes.map((p) => ({ valor: String(p['id']), texto: `${p['nombre']} (${formatearPrecio(p['precioConIva'] ?? p['precio'])})` }));

/** Acompañantes que admite el plan: el número de personas menos el titular. */
export function limiteAcompanantes(planes: Fila[], planId: unknown): number {
  const p = planes.find((x) => String(x['id']) === String(planId));
  return Math.max(0, Number(p?.['personas'] || 1) - 1);
}

/** Promociones que aplican al plan y están vigentes hoy (la tabla promocion no tiene estado: solo fechaIni/fechaFin). */
export function promocionesVigentes(relaciones: Fila[], promociones: Fila[], hoy: string): Fila[] {
  const ids = new Set(relaciones.map((r) => String(r['promocionId'])));
  if (!ids.size) return [];
  return promociones.filter((p) => {
    const ini = p['fechaIni'] ?? p['fechaInicio'];
    return ids.has(String(p['id'])) && (!ini || String(ini).slice(0, 10) <= hoy) && (!p['fechaFin'] || String(p['fechaFin']).slice(0, 10) >= hoy);
  });
}

/** Cuerpo de `POST /admin/inscripciones`. */
export function cuerpoNuevaInscripcion(v: { clienteId: string; membresiaId: string; fechaInicio?: string; promocionId?: string; empAutorizaId?: string }, acompanantes: string[], pagos: PagoCobro[]): Record<string, unknown> {
  return {
    clienteId: v.clienteId.trim(),
    membresiaId: v.membresiaId,
    ...(v.fechaInicio ? { fechaInicio: v.fechaInicio } : {}),
    ...(acompanantes.length ? { acompanantes } : {}),
    ...(v.promocionId ? { promocionId: Number(v.promocionId) } : {}),
    ...(v.empAutorizaId ? { empAutorizaId: v.empAutorizaId } : {}),
    pagos,
  };
}

/** Cuerpo de `POST /admin/inscripciones/:id/renovar`. */
export function cuerpoRenovar(v: Record<string, unknown>, pagos: PagoCobro[]): Record<string, unknown> {
  return { membresiaId: v['membresiaId'], ...(v['promocionId'] ? { promocionId: Number(v['promocionId']) } : {}), ...(v['empAutorizaId'] ? { empAutorizaId: v['empAutorizaId'] } : {}), pagos };
}

/** Las inscripciones pendientes de pago (las que vienen de la web) se cobran en recepción. */
export const puedeCobrarInscripcion = (i: Fila): boolean => i['estado'] === 'P';
export const aceptaAcompanantes = (i: Fila): boolean => ['A', 'P'].includes(String(i['estado']));
