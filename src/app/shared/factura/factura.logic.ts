type Reg = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- el detalle de la factura llega con varias formas (factura.controller.js)

export interface LineaFactura {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number;
  subtotal: number;
}

const num = (v: unknown): number => Number(v ?? 0) || 0;

export const numeroFactura = (f: Reg | null | undefined): string => String(f?.['numeroFactura'] || f?.['numFactura'] || f?.['numComprobante'] || f?.['id'] || '');
export const numeroSri = (f: Reg | null | undefined): string => String(f?.['numeroSri'] || f?.['numSri'] || f?.['sri']?.numero || f?.['numComprobante'] || '');

/** Líneas facturadas a partir del detalle de `GET /admin/facturas/:id` (venta, inscripción o ambas). */
export function lineasFactura(f: Reg | null | undefined): LineaFactura[] {
  const directas = f?.['detalles'] || f?.['lineas'] || f?.['items'] || f?.['detalle'];
  const insc = f?.['inscripcion'];
  const crudas: Reg[] =
    Array.isArray(directas) && directas.length
      ? directas
      : [
          ...(f?.['venta']?.detalles || f?.['venta']?.items || []),
          ...(insc
            ? [{ descripcion: insc.membresia?.nombre || insc.plan?.nombre || `Inscripción ${insc.id ?? f?.['inscripcionId'] ?? ''}`, cantidad: 1, precioUnitario: insc.precio ?? insc.total, descuento: insc.descuento, subtotal: insc.subtotal ?? insc.total }]
            : []),
        ];
  return crudas.map((l) => {
    const cantidad = num(l['cantidad'] ?? 1) || 1;
    const precioUnitario = num(l['precioUnitario'] ?? l['precio'] ?? l['valorUnitario']);
    const descuento = num(l['descuento']);
    return {
      descripcion: String(l['descripcion'] || l['nombre'] || l['concepto'] || l['producto']?.nombre || (typeof l['producto'] === 'string' ? l['producto'] : '') || l['membresia']?.nombre || l['productoId'] || ''),
      cantidad,
      precioUnitario,
      descuento,
      subtotal: l['subtotal'] != null ? num(l['subtotal']) : Math.round((precioUnitario * cantidad - descuento) * 100) / 100,
    };
  });
}

export function subtotalFactura(f: Reg, lineas: LineaFactura[]): number {
  if (f['subtotal'] != null) return num(f['subtotal']);
  if (f['subtotal0'] != null || f['subtotalIva'] != null) return num(f['subtotal0']) + num(f['subtotalIva']);
  return lineas.reduce((a, l) => a + l.subtotal, 0);
}

export const ivaFactura = (f: Reg): number => num(f['valorIva'] ?? f['iva']);

export function clienteFactura(f: Reg): string {
  const c = f['cliente'];
  const nombre = typeof c === 'string' ? c : (c?.nombre || c?.razonSocial || f['clienteId'] || '');
  const id = c?.id || f['clienteId'];
  return id && id !== nombre ? `${nombre} · ${id}` : String(nombre);
}

export function origenFactura(f: Reg): string {
  return [f['ventaId'] && `Venta ${f['ventaId']}`, f['inscripcionId'] && `Inscripción ${f['inscripcionId']}`].filter(Boolean).join(' · ');
}

/** Pendientes de factura del backend → `venta:ID` / `inscripcion:ID` (para mostrar «Generar factura» solo donde falta). */
export function idsDePendientes(pendientes: Reg[]): Set<string> {
  const ids = new Set<string>();
  for (const p of pendientes) {
    const tipo = String(p['tipo'] ?? '').toLowerCase();
    const numero = p['numero'] ?? p['numeroOperacion'] ?? p['id'];
    if (tipo.includes('inscrip')) ids.add(`inscripcion:${numero}`);
    else if (tipo.includes('venta')) ids.add(`venta:${numero}`);
  }
  return ids;
}

export const CEDULA_CONSUMIDOR_FINAL = '9999999999';
/** Tope del SRI para facturar a consumidor final (USD). */
export const TOPE_CONSUMIDOR_FINAL = 50;

/** ¿La factura está a nombre de CONSUMIDOR FINAL? Mira el cliente en sus distintas formas de llegar. */
export function esConsumidorFinal(f: Reg | null | undefined): boolean {
  if (!f) return false;
  if (f['esConsumidorFinal'] === true) return true;
  const c = f['cliente'];
  const anidado = typeof c === 'object' && c ? (c as Reg) : null;
  const ids = [f['clienteId'], f['cedula'], f['identificacion'], f['clienteCedula'], f['ruc'], anidado?.['id'], anidado?.['cedula'], anidado?.['identificacion'], typeof c === 'string' ? c : null];
  if (ids.some((x) => String(x ?? '').trim() === CEDULA_CONSUMIDOR_FINAL)) return true;
  const nombre = String(anidado?.['nombre'] ?? f['clienteNombre'] ?? f['nombreCliente'] ?? (typeof c === 'string' ? c : ''));
  return nombre.trim().toUpperCase() === 'CONSUMIDOR FINAL';
}

/** Una venta a consumidor final por encima del tope exige un cliente identificado. */
export const excedeTopeConsumidorFinal = (cliente: string, total: number | null | undefined): boolean => cliente === CEDULA_CONSUMIDOR_FINAL && Number(total ?? 0) > TOPE_CONSUMIDOR_FINAL;
