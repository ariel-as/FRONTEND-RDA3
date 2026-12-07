import { etiquetaCampo, fechaLocal, valorConEtiqueta } from '../../../shared/etiquetas';

type Obj = Record<string, unknown>;

/** Mismos reportes y permisos de admin-reportes.controller.js. */
export const REPORTES: [string, string, string | string[]][] = [
  ['clientes', 'Clientes activos, por vencer y vencidos', ['reportes:clientes', 'reportes:todos']],
  ['entradas', 'Entradas por día y hora, y aforo', ['reportes:entradas', 'reportes:todos']],
  ['ventas', 'Ventas por día y producto (local y web)', 'reportes:todos'],
  ['ganancia', 'Ganancia por producto', 'reportes:todos'],
  ['inventario', 'Inventario valorizado, por caducar y bajo mínimo', 'reportes:todos'],
  ['inscripciones', 'Ingresos por plan', 'reportes:todos'],
  ['caja', 'Cuadres y cierres de caja', 'reportes:todos'],
  ['comisiones', 'Comisiones de aliados cobradas', 'reportes:todos'],
];

export interface Grafico { etiqueta: string; valor: string; barras: { texto: string; valor: number; pct: number }[] }
export interface TablaReporte { titulo: string; columnas: string[]; claves: string[]; filas: string[][] }
export interface Seccion { lineas: { etiqueta: string; valor: string }[]; tablas: TablaReporte[] }

/** Rango por defecto: del mismo día del mes pasado a hoy. */
export function rangoInicial(hoy = new Date()): { desde: string; hasta: string } {
  const antes = new Date(hoy);
  antes.setMonth(hoy.getMonth() - 1);
  return { desde: antes.toLocaleDateString('en-CA'), hasta: hoy.toLocaleDateString('en-CA') };
}

export const errorRango = (desde: string, hasta: string): string => (desde && hasta && desde > hasta ? 'La fecha inicial debe ser anterior a la final.' : '');
export const parametros = (desde: string, hasta: string): Record<string, string> => ({ ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) });

/** Reportes sin rango de fechas: GET /admin/reportes/inventario no acepta desde/hasta (muestra el inventario actual). */
export const SIN_RANGO = ['inventario'];
export const usaRango = (tipo: string): boolean => !SIN_RANGO.includes(tipo);
export const parametrosDe = (tipo: string, desde: string, hasta: string): Record<string, string> => (usaRango(tipo) ? parametros(desde, hasta) : {});

/** Barras para la primera lista que tenga una etiqueta y un número (máx. 31); la tabla tiene los mismos datos. */
export function graficoDe(datos: unknown): Grafico | null {
  const listas = Object.values((datos as Obj) || {}).filter((v) => Array.isArray(v) && v.length && typeof v[0] === 'object') as Obj[][];
  const filas = listas[0] || (Array.isArray(datos) ? (datos as Obj[]) : null);
  if (!filas?.length) return null;
  const claves = Object.keys(filas[0]);
  const etiqueta = claves.find((k) => typeof filas[0][k] === 'string' || /fecha|hora|dia/i.test(k));
  const valor = claves.find((k) => k !== etiqueta && typeof filas[0][k] === 'number');
  if (!etiqueta || !valor) return null;
  const max = Math.max(...filas.map((f) => Number(f[valor]) || 0), 1);
  return {
    etiqueta: etiquetaCampo(etiqueta),
    valor: etiquetaCampo(valor),
    barras: filas.slice(0, 31).map((f) => ({ texto: celda(etiqueta, f[etiqueta]), valor: Number(f[valor]) || 0, pct: Math.max(0, Math.round(((Number(f[valor]) || 0) / max) * 100)) })),
  };
}

function celda(clave: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  if (/^fecha/i.test(clave) && /^\d{4}-\d{2}-\d{2}T/.test(String(v))) return fechaLocal(v);
  return valorConEtiqueta(clave, v);
}

/** detalleHtml: los valores sueltos como lista y cada lista de objetos como tabla. */
export function seccionesDe(datos: unknown, prefijo = ''): Seccion {
  const s: Seccion = { lineas: [], tablas: [] };
  if (Array.isArray(datos)) {
    s.tablas.push(tablaDe(prefijo || 'Resultado', datos));
    return s;
  }
  if (!datos || typeof datos !== 'object') {
    if (datos !== null && datos !== undefined) s.lineas.push({ etiqueta: prefijo || 'Resultado', valor: String(datos) });
    return s;
  }
  for (const [k, v] of Object.entries(datos as Obj)) {
    const etiqueta = prefijo ? `${prefijo} · ${etiquetaCampo(k)}` : etiquetaCampo(k);
    if (Array.isArray(v)) {
      if (v.length && typeof v[0] === 'object') s.tablas.push(tablaDe(etiqueta, v as Obj[]));
      else s.lineas.push({ etiqueta, valor: v.length ? v.join(', ') : '—' });
    } else if (v && typeof v === 'object') {
      const sub = seccionesDe(v, etiqueta);
      s.lineas.push(...sub.lineas);
      s.tablas.push(...sub.tablas);
    } else s.lineas.push({ etiqueta, valor: celda(k, v) });
  }
  return s;
}

function tablaDe(titulo: string, filas: unknown[]): TablaReporte {
  const objetos = filas.filter((f) => f && typeof f === 'object') as Obj[];
  const claves = [...new Set(objetos.flatMap((f) => Object.keys(f)))];
  return { titulo, claves, columnas: claves.map(etiquetaCampo), filas: objetos.map((f) => claves.map((k) => celda(k, f[k]))) };
}
