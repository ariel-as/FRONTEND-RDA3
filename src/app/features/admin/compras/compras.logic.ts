import { Cuerpo } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';

export const PATRON_IDENTIFICACION = '^\\d{10}(\\d{3})?$';

const num = (x: unknown): number => Number(x) || 0;

/** Línea de una orden nueva: el costo sale del catálogo del proveedor y no se edita. */
export interface LineaOrden {
  productoId: string;
  nombre: string;
  codigo: string;
  costoUnit: number;
  cantidad: number;
  cantidadMinima: number;
  /** Solo en productos que se compran por empaque (factor > 1); `cantidad` sigue en unidades. */
  empaque?: Empaque;
  empaques?: number;
  sueltas?: number;
}

/** Presentación de compra que viene del catálogo del proveedor. */
export interface Empaque {
  unidades: number;
  nombre: string;
  permiteSueltas: boolean;
}

/** Empaque de un registro del catálogo o de una línea de orden; `undefined` si se compra por unidad. */
export function empaqueDe(c: Registro): Empaque | undefined {
  const unidades = num(c['unidadesEmpaque']);
  if (unidades <= 1) return undefined;
  return { unidades, nombre: String(c['nombreEmpaque'] ?? '').trim(), permiteSueltas: c['permiteSueltas'] === 'S' };
}

function singular(nombre: string): string {
  const n = nombre.toLowerCase() || 'empaque';
  if (n.endsWith('ones')) return `${n.slice(0, -4)}ón`;
  return n.endsWith('s') ? n.slice(0, -1) : n;
}

function plural(nombre: string): string {
  const n = singular(nombre);
  if (n.endsWith('ón')) return `${n.slice(0, -2)}ones`;
  return /[aeiouáéíóú]$/.test(n) || !/[dljnrz]$/.test(n) ? `${n}s` : `${n}es`;
}

/** «Paquetes», «Cajas»… para la etiqueta del campo. */
export function etiquetaEmpaques(e: Empaque): string {
  const p = plural(e.nombre);
  return p.charAt(0).toUpperCase() + p.slice(1);
}

const contar = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** «2 paquetes + 4 sueltas = 52 unidades» (línea de una orden nueva). */
export function resumenEmpaques(l: LineaOrden): string {
  if (!l.empaque) return '';
  const partes = [contar(l.empaques ?? 0, singular(l.empaque.nombre), plural(l.empaque.nombre))];
  if (l.sueltas) partes.push(contar(l.sueltas, 'suelta', 'sueltas'));
  return `${partes.join(' + ')} = ${contar(l.cantidad, 'unidad', 'unidades')}`;
}

/** «(2 paquetes de 24 + 4 sueltas)» junto a una cantidad en unidades; vacío si se compra por unidad. */
export function equivalenteEmpaques(cantidad: number, e: Empaque | undefined): string {
  if (!e || !(cantidad > 0)) return '';
  const llenos = Math.floor(cantidad / e.unidades);
  const resto = cantidad % e.unidades;
  const partes: string[] = [];
  if (llenos) partes.push(`${contar(llenos, singular(e.nombre), plural(e.nombre))} de ${e.unidades}`);
  if (resto) partes.push(contar(resto, 'suelta', 'sueltas'));
  return `(${partes.join(' + ')})`;
}

/** La cantidad de la línea (en unidades) a partir de los empaques y las sueltas. */
export function conEmpaques(l: LineaOrden, cambio: { empaques?: number; sueltas?: number }): LineaOrden {
  const empaques = cambio.empaques ?? l.empaques ?? 0;
  const sueltas = cambio.sueltas ?? l.sueltas ?? 0;
  return { ...l, empaques, sueltas, cantidad: empaques * (l.empaque?.unidades ?? 1) + sueltas };
}

export const minimoLinea = (c: { cantidadMinima?: unknown } | Registro): number => Math.max(1, num((c as { cantidadMinima?: unknown }).cantidadMinima));

/** Línea nueva desde un registro del catálogo; la cantidad inicial es el mínimo del proveedor. */
export function lineaDesdeCatalogo(c: Registro): LineaOrden {
  const linea: LineaOrden = {
    productoId: String(c['productoId']),
    nombre: String(c['nombre'] ?? c['productoId']),
    codigo: String(c['codigo'] ?? c['productoId']),
    costoUnit: num(c['costoUnit']),
    cantidad: minimoLinea(c),
    cantidadMinima: num(c['cantidadMinima']),
  };
  const empaque = empaqueDe(c);
  if (!empaque) return linea;
  // La cantidad inicial son los empaques completos que cubren el mínimo.
  return conEmpaques({ ...linea, empaque }, { empaques: Math.ceil(minimoLinea(c) / empaque.unidades), sueltas: 0 });
}

export const totalOrden = (lineas: LineaOrden[]): number => lineas.reduce((t, l) => t + l.costoUnit * l.cantidad, 0);

/** Sin líneas no se guarda; cada cantidad es entera y cumple el mínimo del proveedor. */
export function erroresOrden(lineas: LineaOrden[]): { general?: string; lineas: Record<string, string> } {
  const porLinea: Record<string, string> = {};
  if (!lineas.length) return { general: 'Agrega al menos un producto a la orden.', lineas: porLinea };
  for (const l of lineas) {
    const min = Math.max(1, l.cantidadMinima);
    const error = l.empaque ? errorEmpaques(l, l.empaque) : '';
    if (error) porLinea[l.productoId] = error;
    else if (!Number.isInteger(l.cantidad) || l.cantidad < min) {
      porLinea[l.productoId] = l.cantidadMinima ? `La cantidad mínima de ${l.nombre} es ${l.cantidadMinima}.` : 'Escribe una cantidad entera mayor que cero.';
    }
  }
  return { lineas: porLinea };
}

function errorEmpaques(l: LineaOrden, e: Empaque): string {
  const empaques = l.empaques ?? 0;
  const sueltas = l.sueltas ?? 0;
  if (!Number.isInteger(empaques) || empaques < 0) return `Escribe una cantidad entera de ${plural(e.nombre)}.`;
  if (e.permiteSueltas && (!Number.isInteger(sueltas) || sueltas < 0 || sueltas >= e.unidades)) return `Las unidades sueltas van de 0 a ${e.unidades - 1}.`;
  return '';
}

/** Cuerpo de `POST /admin/compras`: solo producto y cantidad (el servidor usa el costo del catálogo). */
export const cuerpoOrden = (proveedorId: string, fechaEntrega: string, lineas: LineaOrden[]): Cuerpo => ({
  proveedorId,
  ...(fechaEntrega ? { fechaEntrega } : {}),
  items: lineas.map((l) => ({ productoId: l.productoId, cantidad: l.cantidad })),
});

/** Línea de la tabla de recepción. */
export interface LineaRecepcion {
  productoId: string;
  producto: string;
  pedido: number;
  recibido: number;
  pendiente: number;
  cantidad: number;
  costoUnit: number;
  empaque?: Empaque;
  numFabricante: string;
  fechaCaducidad: string;
  caduca: boolean;
  error: string;
}

/** Una fila por línea de la orden, con el pendiente como cantidad por defecto. */
export function lineasDeRecepcion(orden: Registro, caduca: (productoId: string) => boolean = () => false): LineaRecepcion[] {
  const items = (orden['items'] as Registro[] | undefined) ?? [];
  return items.map((l) => {
    const pedido = num(l['cantidad'] ?? l['pedido'] ?? l['cantidadPedida']);
    const recibido = num(l['recibido']);
    const pendiente = Math.max(0, num(l['pendiente'] ?? pedido - recibido));
    const prod = l['producto'];
    const empaque = empaqueDe(l);
    return {
      ...(empaque ? { empaque } : {}),
      productoId: String(l['productoId']),
      producto: String(typeof prod === 'object' && prod ? ((prod as Registro)['nombre'] ?? l['productoId']) : (prod ?? l['nombre'] ?? l['productoId'])),
      pedido,
      recibido,
      pendiente,
      cantidad: pendiente,
      costoUnit: num(l['costoUnit'] ?? l['costo'] ?? l['costoPactado']),
      numFabricante: '',
      fechaCaducidad: '',
      caduca: l['controlaCaducidad'] === 'S' || l['controlaCaducidad'] === true || caduca(String(l['productoId'])),
      error: '',
    };
  });
}

/** Error de una fila de recepción (vacío si está bien). */
export function errorLineaRecepcion(l: LineaRecepcion): string {
  if (!(l.cantidad > 0)) return '';
  if (!Number.isInteger(l.cantidad)) return 'La cantidad debe ser entera.';
  if (l.cantidad > l.pendiente) return `Solo quedan ${l.pendiente} por recibir.`;
  if (!(l.costoUnit >= 0)) return 'El costo no es válido.';
  if (l.caduca && !l.fechaCaducidad) return 'Indica la fecha de caducidad.';
  return '';
}

export function errorRecepcion(lineas: LineaRecepcion[]): string | null {
  if (!lineas.some((l) => l.cantidad > 0)) return 'Indica la cantidad de al menos una línea.';
  return lineas.some((l) => errorLineaRecepcion(l)) ? 'Revisa las líneas marcadas.' : null;
}

/** Cuerpo de `POST /admin/compras/:id/recepciones`: las líneas en 0 no se envían. */
export function cuerpoRecepcion(lineas: LineaRecepcion[], observacion: string): Cuerpo {
  return {
    items: lineas
      .filter((l) => l.cantidad > 0)
      .map((l) => ({
        productoId: l.productoId,
        cantidad: l.cantidad,
        costoUnit: l.costoUnit,
        ...(l.caduca && l.fechaCaducidad ? { fechaCaducidad: l.fechaCaducidad } : {}),
        ...(l.numFabricante.trim() ? { numFabricante: l.numFabricante.trim() } : {}),
      })),
    ...(observacion.trim() ? { observacion: observacion.trim() } : {}),
  };
}

/** El detalle de la orden con el equivalente en empaques junto a la cantidad de cada línea. */
export function ordenConEmpaques(orden: Registro): Registro {
  const items = orden['items'] as Registro[] | undefined;
  if (!items) return orden;
  return {
    ...orden,
    items: items.map((item) => {
      const { unidadesEmpaque, nombreEmpaque, permiteSueltas, ...resto } = item;
      const texto = equivalenteEmpaques(num(item['cantidad']), empaqueDe({ unidadesEmpaque, nombreEmpaque, permiteSueltas }));
      return texto ? { ...resto, cantidad: `${item['cantidad']} ${texto}` } : resto;
    }),
  };
}

const redondear = (n: number): number => Number(n.toFixed(4));
const hastaDosDecimales = (n: number): boolean => Math.abs(n * 100 - Math.round(n * 100)) < 1e-7;

export const ERROR_COSTO_EMPAQUE = 'El costo por unidad quedaría con más de 2 decimales; ajusta el costo del empaque.';

export const costoPorEmpaque = (costoUnit: number, unidades: number): number => redondear(costoUnit * unidades);

/** Costo por unidad desde el costo del empaque; `null` si daría más de 2 decimales. */
export function costoPorUnidad(costoEmpaque: number, unidades: number): number | null {
  const q = costoEmpaque / unidades;
  return hastaDosDecimales(q) ? Math.round(q * 100) / 100 : null;
}

/** Cuerpo del catálogo del proveedor (`PUT /admin/proveedores/:id/productos/:productoId`). */
export function cuerpoCatalogo(v: Record<string, unknown>, estado?: string, unidadesGuardadas = 1): Cuerpo {
  const cod = String(v['codigoProveedor'] ?? '').trim();
  return {
    costoUnit: Number(v['costoUnit']),
    ...(cod ? { codigoProveedor: cod } : {}),
    ...(v['cantidadMinima'] ? { cantidadMinima: Number(v['cantidadMinima']) } : {}),
    ...(estado ? { estado } : {}),
    ...cuerpoEmpaque(v, unidadesGuardadas),
  };
}

/** Con factor 1 no se envía nada, salvo que antes tuviera empaque y haya que quitarlo. */
function cuerpoEmpaque(v: Record<string, unknown>, unidadesGuardadas: number): Cuerpo {
  const unidades = num(v['unidadesEmpaque']) || 1;
  if (unidades <= 1) return unidadesGuardadas > 1 ? { unidadesEmpaque: 1, nombreEmpaque: null, permiteSueltas: 'N' } : {};
  return { unidadesEmpaque: unidades, nombreEmpaque: String(v['nombreEmpaque'] ?? '').trim() || null, permiteSueltas: v['permiteSueltas'] ? 'S' : 'N' };
}
