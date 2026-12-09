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

export interface Barra { texto: string; valor: number; pct: number; tono?: string; icono?: string }
export interface Grafico { etiqueta: string; valor: string; barras: Barra[]; dinero?: boolean }
/** `tonos`: color de la insignia de cada fila en la columna `colInsignia` (success, warning, danger…). */
export interface TablaReporte { titulo: string; columnas: string[]; claves: string[]; filas: string[][]; colInsignia?: number; tonos?: string[] }
export interface Seccion { lineas: { etiqueta: string; valor: string }[]; tablas: TablaReporte[] }
export interface Tarjeta { etiqueta: string; valor: number; icono: string; tono: string }
export interface Presentacion { tarjetas: Tarjeta[]; grafico: Grafico | null; seccion: Seccion }

/** Columnas internas (ids, cédulas, códigos) que no se muestran ni se grafican. */
export const esColumnaInterna = (clave: string): boolean => clave === 'id' || /Id$/.test(clave) || clave === 'cedula';
const DINERO = new Set(['monto', 'total', 'neto', 'costo', 'ganancia', 'ingresoNeto', 'valor', 'valorVenta', 'costoPromedio', 'totalValorizado', 'efectivo', 'transferencia', 'transferencias', 'egresos', 'ingresosEfectivo', 'saldoInicial', 'saldoFinal', 'efectivoContado', 'diferencia', 'faltantes', 'sobrantes', 'diferenciaNeta', 'totalEfectivo', 'totalTransf', 'totalEgresos']);
const usd = (n: number): string => `$${n.toFixed(2)}`;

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
  const claves = Object.keys(filas[0]).filter((k) => !esColumnaInterna(k));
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
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'number' && DINERO.has(clave)) return usd(v);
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
  const todas = [...new Set(objetos.flatMap((f) => Object.keys(f)))];
  // Sin ids ni códigos: el código de tipo se oculta si ya hay su nombre.
  const claves = todas.filter((k) => !esColumnaInterna(k) && !(k === 'tipo' && todas.includes('tipoNombre')));
  return { titulo, claves, columnas: claves.map(etiquetaCampo), filas: objetos.map((f) => claves.map((k) => celda(k, f[k]))) };
}

type Fila = Record<string, unknown>;
const lista = (v: unknown): Fila[] => (Array.isArray(v) ? (v as Fila[]) : []);
const num = (v: unknown): number => Number(v) || 0;
const CONSUMIDOR_FINAL = '9999999999';

const diaMs = (iso: string): number => new Date(`${iso.slice(0, 10)}T12:00:00`).getTime();
export const diasEntre = (desde: string, hasta: string): number => Math.round((diaMs(hasta) - diaMs(desde)) / 86_400_000);
const fechaCorta = (iso: unknown): string => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');

/** ¿Es un cliente real con plan? Se excluyen CONSUMIDOR FINAL y los pases diarios. */
export const esClienteDePlan = (f: Fila): boolean =>
  String(f['clienteId']) !== CONSUMIDOR_FINAL && f['membresiaId'] !== 'PDI' && !/^pase diario$/i.test(String(f['plan'] ?? '')) && !/consumidor\s+final/i.test(String(f['nombre'] ?? ''));

const ESTADOS_CLIENTE = {
  'Por vencer': { tono: 'warning', icono: 'exclamation-triangle-fill', orden: 0 },
  Vencido: { tono: 'danger', icono: 'x-circle-fill', orden: 1 },
  Activo: { tono: 'success', icono: 'check-circle-fill', orden: 2 },
} as const;
type EstadoCliente = keyof typeof ESTADOS_CLIENTE;

/** Reporte de clientes: tarjetas, barras con los tres conteos y una tabla legible (sin ids ni titulares). */
export function presentarClientes(datos: unknown, hoy = new Date().toLocaleDateString('en-CA')): Presentacion {
  const d = (datos as Fila) || {};
  const dias = num(d['dias']) || 7;
  const limite = (iso: string): boolean => diasEntre(hoy, iso) <= dias;
  const filas: { cliente: string; cedula: string; plan: string; inicio: unknown; fin: unknown; restantes: string; estado: EstadoCliente; dias: number }[] = [];
  const agregar = (f: Fila, estado: EstadoCliente): void => {
    const fin = f['fechaFin'] ? String(f['fechaFin']) : '';
    filas.push({
      cliente: String(f['nombre'] ?? '—'), cedula: String(f['clienteId'] ?? ''), plan: String(f['plan'] ?? '—'), inicio: f['fechaInicio'], fin,
      restantes: estado !== 'Vencido' && fin ? String(diasEntre(hoy, fin)) : '—', estado, dias: fin ? diasEntre(hoy, fin) : 9999,
    });
  };
  for (const f of lista(d['activos']).filter(esClienteDePlan)) agregar(f, f['fechaFin'] && limite(String(f['fechaFin'])) ? 'Por vencer' : 'Activo');
  for (const f of lista(d['vencidos']).filter(esClienteDePlan)) agregar(f, 'Vencido');
  filas.sort((a, b) => ESTADOS_CLIENTE[a.estado].orden - ESTADOS_CLIENTE[b.estado].orden || a.dias - b.dias || a.cliente.localeCompare(b.cliente));

  // Cada cliente cuenta una vez, con su mejor situación: activo, si no por vencer, si no vencido.
  const mejor = new Map<string, EstadoCliente>();
  const rango: Record<EstadoCliente, number> = { Activo: 0, 'Por vencer': 1, Vencido: 2 };
  for (const f of filas) if (!mejor.has(f.cedula) || rango[f.estado] < rango[mejor.get(f.cedula) as EstadoCliente]) mejor.set(f.cedula, f.estado);
  const cuenta = (e: EstadoCliente): number => [...mejor.values()].filter((x) => x === e).length;
  const nombres: [EstadoCliente, string][] = [['Activo', 'Activos'], ['Por vencer', `Por vencer (≤${dias} días)`], ['Vencido', 'Vencidos']];
  const tarjetas: Tarjeta[] = nombres.map(([e, etiqueta]) => ({ etiqueta, valor: cuenta(e), icono: ESTADOS_CLIENTE[e].icono, tono: ESTADOS_CLIENTE[e].tono }));
  const max = Math.max(...tarjetas.map((t) => t.valor), 1);
  const grafico: Grafico = {
    etiqueta: 'Estado', valor: 'Clientes',
    barras: tarjetas.map((t) => ({ texto: t.etiqueta, valor: t.valor, pct: Math.round((t.valor / max) * 100), tono: t.tono, icono: t.icono })),
  };
  const tabla: TablaReporte = {
    titulo: 'Clientes con plan',
    claves: ['cliente', 'plan', 'inicio', 'fin', 'restantes', 'estado'],
    columnas: ['Cliente', 'Plan', 'Inicio', 'Fin', 'Días restantes', 'Estado'],
    filas: filas.map((f) => [`${f.cliente} · ${f.cedula}`, f.plan, fechaCorta(f.inicio), fechaCorta(f.fin), f.restantes, f.estado]),
    colInsignia: 5,
    tonos: filas.map((f) => ESTADOS_CLIENTE[f.estado].tono),
  };
  return { tarjetas, grafico, seccion: { lineas: [], tablas: filas.length ? [tabla] : [] } };
}

function barrasDe(filas: Fila[], etiqueta: (f: Fila) => string, valor: (f: Fila) => number, max = 12): Barra[] {
  const top = filas.slice(0, max);
  const tope = Math.max(...top.map(valor), 1);
  return top.map((f) => ({ texto: etiqueta(f), valor: valor(f), pct: Math.max(0, Math.round((valor(f) / tope) * 100)) }));
}

/** Gráfico propio de cada reporte: solo montos, cantidades y conteos (nunca ids ni códigos). */
export function graficoReporte(tipo: string, datos: unknown): Grafico | null {
  const d = (datos as Fila) || {};
  const hecho = (etiqueta: string, valor: string, barras: Barra[], dinero = false): Grafico | null => (barras.some((b) => b.valor) ? { etiqueta, valor, barras, dinero } : null);
  switch (tipo) {
    case 'entradas':
      return hecho('día', 'Entradas', barrasDe(lista(d['porDia']), (f) => fechaCorta(f['fecha']), (f) => num(f['entradas']), 31));
    case 'ventas': {
      const t = (d['totales'] as Fila) || {};
      const canales: [string, unknown][] = [['Local', (t['local'] as Fila)?.['total']], ['Web', (t['web'] as Fila)?.['total']]];
      return hecho('canal', 'Total vendido', barrasDe(canales.map(([n, v]) => ({ n, v })), (f) => String(f['n']), (f) => num(f['v'])), true);
    }
    case 'ganancia':
      return hecho('producto', 'Ganancia', barrasDe(lista(d['productos']), (f) => String(f['nombre']), (f) => num(f['ganancia']), 10), true);
    case 'inventario':
      return hecho('producto', 'Valor en inventario', barrasDe(lista(d['valorizado']), (f) => String(f['nombre']), (f) => num(f['valor']), 10), true);
    case 'inscripciones':
      return hecho('plan', 'Ingresos', barrasDe(lista(d['porPlan']), (f) => String(f['plan']), (f) => num(f['monto']), 12), true);
    case 'caja': {
      const r = (d['resumen'] as Fila) || {};
      const partes: [string, unknown][] = [['Efectivo', r['ingresosEfectivo']], ['Transferencias', r['transferencias']], ['Egresos', r['egresos']]];
      return hecho('concepto', 'Monto', barrasDe(partes.map(([n, v]) => ({ n, v })), (f) => String(f['n']), (f) => num(f['v'])), true);
    }
    case 'comisiones':
      return hecho('aliado', 'Comisiones cobradas', barrasDe(lista(d['porAliado']), (f) => String(f['aliado']), (f) => num(f['monto']), 12), true);
    default:
      return graficoDe(datos);
  }
}

/** Todo lo que se muestra de un reporte: tarjetas, gráfico y secciones. */
export function presentar(tipo: string, datos: unknown): Presentacion {
  if (tipo === 'clientes') return presentarClientes(datos);
  return { tarjetas: [], grafico: graficoReporte(tipo, datos), seccion: seccionesDe(datos) };
}
