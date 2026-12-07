type Reg = Record<string, unknown>;
const num = (x: unknown): number => Number(x ?? 0) || 0;

export const ESTADOS_NOTA: Record<string, string> = { E: 'Emitida', U: 'Usada', X: 'Anulada' };
export const TIPOS_NOTA: Record<string, string> = { C: 'Cliente', P: 'Proveedor' };
export const DESTINOS: Record<string, string> = { R: 'Vuelve al stock', D: 'Dañado, no vuelve' };

export const origenNota = (n: Reg): string =>
  [n['ventaId'] && `Venta ${n['ventaId']}`, n['facturaId'] && `Factura ${n['facturaId']}`, n['ordenCompraId'] && `Orden de compra ${n['ordenCompraId']}`].filter(Boolean).join(' · ');

export function terceroNota(n: Reg): string {
  const t = n['tipo'] === 'P' ? (n['proveedor'] ?? n['proveedorId']) : (n['cliente'] ?? n['clienteId']);
  return String(typeof t === 'object' && t ? ((t as Reg)['nombre'] ?? '') : (t ?? ''));
}

/** Solo se anulan notas emitidas que no se usaron (saldo = total). */
export const puedeAnularse = (n: Reg): boolean => n['estado'] === 'E' && num(n['saldo']) === num(n['total']);

export interface LineaDevolucion {
  productoId: string;
  nombre: string;
  vendido: number;
  devuelto: number;
  disponible: number;
}

/** Unidades aún devolvibles de cada línea de la venta (vendido − ya devuelto en notas vigentes). */
export function lineasDevolvibles(venta: Reg, devuelto: Record<string, number>): LineaDevolucion[] {
  return ((venta['lineas'] as Reg[] | undefined) ?? []).map((l) => {
    const id = String(l['productoId']);
    const ya = devuelto[id] ?? 0;
    return { productoId: id, nombre: String(l['nombre'] ?? id), vendido: num(l['cantidad']), devuelto: ya, disponible: Math.max(0, num(l['cantidad']) - ya) };
  });
}

/** Valida cantidades enteras, tope por línea, al menos una línea y motivo de 3 o más caracteres. */
export function errorDevolucion(lineas: LineaDevolucion[], v: Record<string, unknown>): string | null {
  for (const [i, l] of lineas.entries()) {
    const c = Number(v[`cantidad-${i}`] ?? 0);
    if (!Number.isInteger(c) || c < 0) return `${l.nombre}: escribe una cantidad entera.`;
    if (c > l.disponible) return `${l.nombre}: máximo ${l.disponible}.`;
  }
  if (!lineas.some((_, i) => Number(v[`cantidad-${i}`] ?? 0) > 0)) return 'Indica al menos un producto a devolver.';
  return String(v['motivo'] ?? '').trim().length < 3 ? 'Escribe el motivo (mínimo 3 caracteres).' : null;
}

/** Cuerpo de `POST /admin/ventas/:id/devoluciones`: solo las líneas con cantidad. */
export function cuerpoDevolucion(lineas: LineaDevolucion[], v: Record<string, unknown>): Record<string, unknown> {
  return {
    motivo: String(v['motivo']).trim(),
    items: lineas
      .map((l, i) => ({ productoId: l.productoId, cantidad: Number(v[`cantidad-${i}`] ?? 0), destino: String(v[`destino-${i}`] || 'R') }))
      .filter((x) => x.cantidad > 0),
  };
}
