type Fila = Record<string, unknown>;

export interface LineaVenta {
  producto: Fila;
  cantidad: number;
  descuento: number;
}

export interface Cotizacion {
  total: number;
  iva: number;
  subtotales: Record<string, number | null>;
}

export const CONSUMIDOR_FINAL = '9999999999';

/** Unidades vendibles: 0 si el producto no está disponible. */
export const stockDe = (p: Fila | null | undefined): number => (p?.['disponible'] === false ? 0 : Math.max(0, Number(p?.['stockVendible'] ?? p?.['stock'] ?? 0)));
/** Precio con IVA de `/admin/productos`: es el que cobra el servidor. */
export const precioDe = (p: Fila | null | undefined): number => Number(p?.['precioConIva'] ?? 0);

export const cantidadEnLineas = (lineas: LineaVenta[], id: unknown): number => lineas.filter((l) => String(l.producto['id']) === String(id)).reduce((t, l) => t + l.cantidad, 0);

/** Cuerpo de `items` para cotizar y cobrar. */
export const itemsVenta = (lineas: LineaVenta[]): { productoId: string; cantidad: number; descuento?: number }[] =>
  lineas.map((l) => ({ productoId: String(l.producto['id']), cantidad: l.cantidad, ...(l.descuento ? { descuento: l.descuento } : {}) }));

const numero = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number(v));

/** Los totales los calcula el servidor (`POST /admin/ventas/cotizacion`); el navegador no suma importes. */
export function leerCotizacion(respuesta: unknown, lineas: LineaVenta[]): Cotizacion {
  const d = ((respuesta as { data?: Fila } | null)?.data ?? respuesta ?? {}) as Fila;
  const items = ((d['items'] ?? d['lineas'] ?? d['detalles'] ?? []) as Fila[]) || [];
  const subtotales: Record<string, number | null> = {};
  items.forEach((it, i) => {
    const id = String(it['productoId'] ?? (it['producto'] as Fila | undefined)?.['id'] ?? lineas[i]?.producto['id'] ?? '');
    subtotales[id] = numero(it['totalConIva'] ?? it['total'] ?? it['subtotalConIva'] ?? it['subtotal']);
  });
  return { total: numero(d['total']) ?? 0, iva: numero(d['valorIva'] ?? d['iva'] ?? d['ivaIncluido'] ?? d['totalIva']) ?? 0, subtotales };
}

/** Errores de stock (409) por producto, a partir de `detalles` del error del servidor. */
export function leerErroresStock(detalles: unknown, mensaje: string, lineas: LineaVenta[]): Record<string, string> {
  const mapa: Record<string, string> = {};
  const arr = (Array.isArray(detalles) ? detalles : detalles ? [detalles] : []) as Fila[];
  arr.forEach((d) => {
    const campo = String(d['campo'] ?? d['field'] ?? d['path'] ?? '');
    const indice = /items\[(\d+)\]/.exec(campo)?.[1];
    const id = d['productoId'] ?? (d['producto'] as Fila | undefined)?.['id'] ?? (indice !== undefined ? lineas[Number(indice)]?.producto['id'] : null);
    if (id !== null && id !== undefined) mapa[String(id)] = String(d['mensaje'] ?? d['message'] ?? mensaje);
  });
  if (!Object.keys(mapa).length) {
    const linea = lineas.find((l) => mensaje.includes(String(l.producto['nombre'])) || mensaje.includes(String(l.producto['id'])));
    if (linea) mapa[String(linea.producto['id'])] = mensaje;
  }
  return mapa;
}

/** Texto bajo el selector de producto: cuántas unidades quedan. */
export function textoStock(producto: Fila | undefined, enLinea: number): string {
  if (!producto) return 'Selecciona un producto para ver cuántas unidades quedan.';
  const stock = stockDe(producto);
  const nombre = String(producto['nombre']);
  if (stock <= 0) return `Sin stock de ${nombre}. No puedes agregarlo.`;
  if (enLinea >= stock) return `Ya agregaste todas las unidades disponibles de ${nombre} (quedan ${stock}).`;
  return `Quedan ${stock} unidades de ${nombre}.`;
}

/** Valida una línea antes de agregarla; devuelve el aviso o null si se puede agregar. */
export function errorAlAgregar(producto: Fila | undefined, cantidad: number, lineas: LineaVenta[]): string | null {
  if (!producto) return 'Elige un producto.';
  const stock = stockDe(producto);
  if (stock <= 0) return `Sin stock de ${producto['nombre']}. No puedes agregarlo.`;
  const libres = Math.max(0, stock - cantidadEnLineas(lineas, producto['id']));
  if (cantidad > libres) return `Solo quedan ${libres} unidades disponibles de ${producto['nombre']}.`;
  return null;
}

/** ¿Se puede cobrar? Hace falta cliente, al menos una línea y una cotización lista del servidor. */
export const puedeCobrar = (cliente: string, lineas: LineaVenta[], cotizacion: Cotizacion | null, cotizando: boolean): boolean =>
  Boolean(cliente) && lineas.length > 0 && !cotizando && cotizacion !== null;
