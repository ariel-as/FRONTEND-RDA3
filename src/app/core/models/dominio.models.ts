// Formas de datos de la API. Son abiertas (índice) porque el backend puede agregar campos;
// solo se tipan los que el frontend usa.
export interface Registro {
  id?: string | number;
  [clave: string]: unknown;
}

export interface Producto extends Registro {
  nombre?: string;
  precio?: number | string;
  precioConIva?: number | string;
  porcentajeIva?: number | string;
  stock?: number;
  stockVendible?: number;
  disponible?: boolean;
  imagenUrl?: string | null;
}

export interface ProductoVista extends Producto {
  id: string;
  precioSinIva: number;
  precio: number;
  porcentajeIva: number;
  imagen: string;
  destacado: boolean;
  disponible: boolean;
  stock: number;
}

export interface Plan extends Registro {
  precio?: number | string;
  precioConIva?: number | string;
  porcentajeIva?: number | string;
  personas?: number;
  numPersonas?: number;
  incluyeRutina?: boolean | string;
  beneficios?: string[];
}

export interface Notificacion {
  id: string | number | undefined;
  titulo: string;
  tipo: string;
  mensaje: string;
  fecha: string | null;
  leida: boolean;
}

export interface ListaNotificaciones {
  items: Notificacion[];
  noLeidas: number;
  pagination?: unknown;
}

export interface ItemPedido {
  productoId: string;
  cantidad: number;
}

export interface CuerpoPedido {
  metodoPago: string;
  refTransferencia?: string;
  items: ItemPedido[];
}

/** Forma que envía el componente de pagos al servidor (sección 5 de la referencia). */
export interface PagoCobro {
  metodoPago: 'EF' | 'TR' | 'NC';
  monto: number;
  referencia?: string;
  notaCreditoId?: number;
}

