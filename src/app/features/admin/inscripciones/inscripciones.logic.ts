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

/** Precio con el descuento de la promoción (precio − %), redondeado a centavos. */
export function precioConDescuento(precio: number, porcentaje: unknown): number {
  const pct = Math.min(100, Math.max(0, Number(porcentaje) || 0));
  return Math.round(precio * (1 - pct / 100) * 100) / 100;
}

export const promocionDe = (promos: Fila[], id: unknown): Fila | undefined => (id ? promos.find((p) => String(p['id']) === String(id)) : undefined);
export const requiereAutorizacion = (promos: Fila[], id: unknown): boolean => promocionDe(promos, id)?.['requiereAutoriz'] === 'S';
export const opcionesPromociones = (promos: Fila[]): { valor: string; texto: string }[] =>
  promos.map((p) => ({ valor: String(p['id']), texto: `${p['descripcion'] || p['nombre'] || p['id']} (${p['porcentaje'] ?? ''} %)` }));
export const opcionesAdministradores = (empleados: Fila[]): { valor: string; texto: string }[] =>
  empleados.map((e) => ({ valor: String(e['id']), texto: `${e['nombre'] ?? ''} ${e['apellido'] ?? ''}`.trim() || String(e['id']) }));

/** Plan de una fila de inscripción (por `membresiaId`). */
export const planDeInscripcion = (planes: Fila[], i: Fila): Fila | undefined => planes.find((p) => String(p['id']) === String(i['membresiaId']));

/** Pase diario: plan de 1 día (duración 1 con unidad D). */
export function esPaseDiario(plan: Fila | undefined): boolean {
  if (!plan) return false;
  const unidad = plan['unidadDuracion'] ?? plan['unidad'];
  return Number(plan['duracion']) === 1 && unidad === 'D';
}

/** Quita del listado las inscripciones de pases diarios (con los datos de la fila o, si no los trae, del plan). */
export function sinPasesDiarios(filas: Fila[], planes: Fila[]): Fila[] {
  return filas.filter((i) => !esPaseDiario(i['duracion'] !== undefined ? i : planDeInscripcion(planes, i)));
}

/** Personas que hay en la inscripción (titular incluido). */
export function integrantesDe(i: Fila): number {
  const l = i['integrantes'];
  if (Array.isArray(l)) return Math.max(1, l.length);
  const n = Number(l ?? i['numIntegrantes'] ?? i['totalIntegrantes']);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** «Agregar acompañante»: el plan es de más de una persona y aún hay cupo. */
export function puedeAgregarAcompanante(i: Fila, planes: Fila[]): boolean {
  const plan = planDeInscripcion(planes, i);
  const personas = Number(i['personas'] ?? i['numPersonas'] ?? plan?.['personas'] ?? plan?.['numPersonas'] ?? 1);
  return personas > 1 && integrantesDe(i) < personas;
}

const ddmm = (f: unknown): string => {
  const [, m, d] = String(f ?? '').slice(0, 10).split('-');
  return d && m ? `${d}/${m}` : '';
};

/** Insignia de suspensión: en curso («Suspendida») o futura («Suspensión programada dd/mm–dd/mm»). Las anuladas no cuentan. */
export function insigniaSuspension(i: Fila, hoy: string): { texto: string; enCurso: boolean } | null {
  const crudas = Array.isArray(i['suspensiones']) ? (i['suspensiones'] as Fila[]) : i['suspension'] ? [i['suspension'] as Fila] : [];
  const vigentes = crudas.filter((s) => !['X', 'N', 'I'].includes(String(s['estado'] ?? '')) && s['fechaFin'] && String(s['fechaFin']).slice(0, 10) >= hoy);
  const enCurso = vigentes.find((s) => String(s['fechaInicio'] ?? '').slice(0, 10) <= hoy);
  if (enCurso || i['estado'] === 'S') return { texto: 'Suspendida', enCurso: true };
  const futura = vigentes.sort((a, b) => String(a['fechaInicio']).localeCompare(String(b['fechaInicio'])))[0];
  return futura ? { texto: `Suspensión programada ${ddmm(futura['fechaInicio'])}–${ddmm(futura['fechaFin'])}`, enCurso: false } : null;
}
