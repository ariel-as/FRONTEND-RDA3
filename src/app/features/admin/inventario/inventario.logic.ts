import { Registro } from '../../../core/models/dominio.models';
import { Cuerpo } from '../../../core/models/api.models';

/** Códigos de movimiento del kárdex (H2: se muestran con su nombre). */
export const TIPOS_KARDEX: Record<string, string> = {
  COM: 'Compra',
  VEN: 'Venta',
  ANV: 'Anulación de venta',
  AJP: 'Ajuste positivo',
  AJN: 'Ajuste negativo',
  CAD: 'Baja por caducidad',
  DCL: 'Devolución de cliente',
  DPR: 'Devolución a proveedor',
};

export const nombreMovimiento = (codigo: unknown): string => TIPOS_KARDEX[String(codigo ?? '')] ?? String(codigo ?? '');

/** Opciones del filtro de estado: el estado C se separa en dos (corrección de la referencia). */
export const OPCIONES_ESTADO_LOTE = [
  { valor: 'D', texto: 'Disponible' },
  { valor: 'A', texto: 'Agotado' },
  { valor: 'B', texto: 'Bloqueado' },
  { valor: 'CP', texto: 'Caducado – pendiente de baja' },
  { valor: 'CB', texto: 'Caducado – dado de baja' },
];

const unidades = (l: Registro): number => Number(l['cantidadDisponible']) || 0;

/** El servidor solo entiende C: la separación en pendiente/dado de baja se aplica sobre la lista. */
export const estadoParaServidor = (filtro: string): string => (filtro === 'CP' || filtro === 'CB' ? 'C' : filtro);

export function coincideEstado(l: Registro, filtro: string): boolean {
  if (filtro === 'CP') return l['estado'] === 'C' && unidades(l) > 0;
  if (filtro === 'CB') return l['estado'] === 'C' && unidades(l) <= 0;
  return !filtro || l['estado'] === filtro;
}

export const esCaducado = (l: Registro, hoy: string): boolean => Boolean(l['fechaCaducidad']) && String(l['fechaCaducidad']).slice(0, 10) < hoy;

/** Se puede dar de baja: la fecha ya pasó y quedan unidades, sea cual sea el estado. */
export const puedeDarseDeBaja = (l: Registro, hoy: string): boolean => esCaducado(l, hoy) && unidades(l) > 0;

const definido = (v: unknown): boolean => v !== undefined && v !== null && v !== '';

/**
 * Producto con control de caducidad (FEFO). Manda el producto (metodoSalida 'E' o controlaCaducidad 'S');
 * solo si no viene esa información se mira el lote (tipoInventario o fecha de caducidad).
 */
export function esFefo(r: Registro | null | undefined, producto?: Registro | null): boolean {
  const anidado = r?.['producto'];
  const fuentes = [producto, typeof anidado === 'object' && anidado ? (anidado as Registro) : undefined, r].filter(Boolean) as Registro[];
  const p = fuentes.find((f) => definido(f['metodoSalida']) || definido(f['controlaCaducidad']));
  if (p) return p['metodoSalida'] === 'E' || p['controlaCaducidad'] === 'S' || p['controlaCaducidad'] === true;
  return r?.['tipoInventario'] === 'FEFO' || Boolean(r?.['fechaCaducidad']);
}

export const tipoInventarioTexto = (r: Registro, producto?: Registro | null): string =>
  esFefo(r, producto) ? 'FEFO: sale primero lo que caduca antes' : 'FIFO: sale primero lo que entró antes';

export function diasParaCaducar(fecha: unknown, hoy: string): number | null {
  if (!fecha) return null;
  const a = Date.parse(`${String(fecha).slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${hoy}T00:00:00Z`);
  return Math.round((a - b) / 86400000);
}

export function situacionCaducidad(fecha: unknown, hoy: string, dias?: unknown): string {
  if (!fecha) return 'No caduca';
  const n = dias !== undefined && dias !== null && Number.isFinite(Number(dias)) ? Number(dias) : diasParaCaducar(fecha, hoy);
  if (n === null) return 'No caduca';
  if (n < 0) return Math.abs(n) === 1 ? 'Caducó hace 1 día' : `Caducó hace ${Math.abs(n)} días`;
  if (n === 0) return 'Caduca hoy';
  return n === 1 ? 'Caduca en 1 día' : `Caduca en ${n} días`;
}

export function proximaCaducidad(productoId: unknown, lotes: Registro[]): string | null {
  const c = lotes
    .filter((l) => String(l['productoId']) === String(productoId) && l['fechaCaducidad'] && (Number(l['cantidadDisponible'] ?? l['cantidad']) || 0) > 0)
    .map((l) => String(l['fechaCaducidad']).slice(0, 10))
    .sort();
  return c[0] ?? null;
}

/** Cuerpo de `POST /admin/inventario/entradas` (recibir sin orden). */
export function cuerpoEntrada(v: Record<string, unknown>): Cuerpo {
  const t = (x: unknown): string => String(x ?? '').trim();
  return {
    productoId: v['productoId'],
    cantidad: Number(v['cantidad']),
    costoUnit: Number(v['costoUnit']),
    ...(t(v['fechaCaducidad']) ? { fechaCaducidad: t(v['fechaCaducidad']) } : {}),
    ...(t(v['numFabricante']) ? { numFabricante: t(v['numFabricante']) } : {}),
    ...(t(v['observacion']) ? { observacion: t(v['observacion']) } : {}),
  };
}

/** Valida el ajuste: motivo (observación) obligatorio, cantidad distinta de cero y caducidad si entra un lote que caduca. */
export function errorAjuste(v: Record<string, unknown>, producto: Registro | undefined, hoy: string): { campo: string; mensaje: string } | null {
  if (!String(v['productoId'] ?? '')) return { campo: 'productoId', mensaje: 'Elige un producto.' };
  const cantidad = Number(v['cantidad']);
  if (!cantidad) return { campo: 'cantidad', mensaje: 'La cantidad no puede ser cero.' };
  if (!String(v['observacion'] ?? '').trim()) return { campo: 'observacion', mensaje: 'Escribe el motivo del ajuste.' };
  if (cantidad > 0 && esFefo(producto)) {
    const f = String(v['fechaCaducidad'] ?? '');
    if (!f) return { campo: 'fechaCaducidad', mensaje: 'Indica la fecha de caducidad del lote.' };
    if (f < hoy) return { campo: 'fechaCaducidad', mensaje: 'La fecha de caducidad no puede estar en el pasado.' };
  }
  return null;
}

/** Cuerpo de `POST /admin/inventario/ajustes`. */
export function cuerpoAjuste(v: Record<string, unknown>, producto: Registro | undefined): Cuerpo {
  const conLote = Number(v['cantidad']) > 0 && esFefo(producto);
  return {
    productoId: v['productoId'],
    cantidad: Number(v['cantidad']),
    observacion: String(v['observacion']).trim(),
    ...(conLote && v['fechaCaducidad'] ? { fechaCaducidad: v['fechaCaducidad'] } : {}),
    ...(conLote && v['costoUnit'] !== undefined && v['costoUnit'] !== '' ? { costoUnit: Number(v['costoUnit']) } : {}),
  };
}

export interface MovimientoVista {
  texto: string;
  icono: string;
  /** Color semántico del texto de la insignia. */
  tono: 'exito' | 'error' | 'info' | 'advertencia';
}

/** Insignia del movimiento: Compra, Venta, Devolución cliente, Devolución proveedor o Ajuste (nunca solo color: ícono + texto). */
export function movimientoVista(codigo: unknown): MovimientoVista {
  switch (String(codigo ?? '')) {
    case 'COM':
      return { texto: 'Compra', icono: 'bag-plus', tono: 'info' };
    case 'VEN':
      return { texto: 'Venta', icono: 'cart-check', tono: 'exito' };
    case 'ANV':
      return { texto: 'Anulación de venta', icono: 'x-circle', tono: 'advertencia' };
    case 'DCL':
      return { texto: 'Devolución cliente', icono: 'arrow-return-left', tono: 'advertencia' };
    case 'DPR':
      return { texto: 'Devolución proveedor', icono: 'arrow-return-right', tono: 'advertencia' };
    case 'AJP':
    case 'AJN':
    case 'CAD':
      return { texto: 'Ajuste', icono: 'sliders', tono: 'info' };
    default:
      return { texto: nombreMovimiento(codigo), icono: 'dot', tono: 'info' };
  }
}

/** Cantidad con signo: «+5» para entradas, «−3» para salidas (sentido I/E del kárdex). */
export function cantidadConSigno(k: Registro): { texto: string; sentido: 'entrada' | 'salida' | 'neutro' } {
  const n = Math.abs(Number(k['cantidad']) || 0);
  if (k['sentido'] === 'I') return { texto: `+${n}`, sentido: 'entrada' };
  if (k['sentido'] === 'E') return { texto: `\u2212${n}`, sentido: 'salida' };
  return { texto: String(k['cantidad'] ?? ''), sentido: 'neutro' };
}
