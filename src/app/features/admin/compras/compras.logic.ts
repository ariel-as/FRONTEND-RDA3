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
}

export const minimoLinea = (c: { cantidadMinima?: unknown } | Registro): number => Math.max(1, num((c as { cantidadMinima?: unknown }).cantidadMinima));

/** Línea nueva desde un registro del catálogo; la cantidad inicial es el mínimo del proveedor. */
export function lineaDesdeCatalogo(c: Registro): LineaOrden {
  return {
    productoId: String(c['productoId']),
    nombre: String(c['nombre'] ?? c['productoId']),
    codigo: String(c['codigo'] ?? c['productoId']),
    costoUnit: num(c['costoUnit']),
    cantidad: minimoLinea(c),
    cantidadMinima: num(c['cantidadMinima']),
  };
}

export const totalOrden = (lineas: LineaOrden[]): number => lineas.reduce((t, l) => t + l.costoUnit * l.cantidad, 0);

/** Sin líneas no se guarda; cada cantidad es entera y cumple el mínimo del proveedor. */
export function erroresOrden(lineas: LineaOrden[]): { general?: string; lineas: Record<string, string> } {
  const porLinea: Record<string, string> = {};
  if (!lineas.length) return { general: 'Agrega al menos un producto a la orden.', lineas: porLinea };
  for (const l of lineas) {
    const min = Math.max(1, l.cantidadMinima);
    if (!Number.isInteger(l.cantidad) || l.cantidad < min) {
      porLinea[l.productoId] = l.cantidadMinima ? `La cantidad mínima de ${l.nombre} es ${l.cantidadMinima}.` : 'Escribe una cantidad entera mayor que cero.';
    }
  }
  return { lineas: porLinea };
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
    return {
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

/** Cuerpo del catálogo del proveedor (`PUT /admin/proveedores/:id/productos/:productoId`). */
export function cuerpoCatalogo(v: Record<string, unknown>, estado?: string): Cuerpo {
  const cod = String(v['codigoProveedor'] ?? '').trim();
  return {
    costoUnit: Number(v['costoUnit']),
    ...(cod ? { codigoProveedor: cod } : {}),
    ...(v['cantidadMinima'] ? { cantidadMinima: Number(v['cantidadMinima']) } : {}),
    ...(estado ? { estado } : {}),
  };
}
