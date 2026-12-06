export type ParamValor = string | number | boolean | null | undefined;
export type Params = Record<string, ParamValor>;

export interface DetalleError {
  campo?: string;
  field?: string;
  path?: string;
  nombre?: string;
  mensaje?: string;
  message?: string;
  [clave: string]: unknown;
}

export interface ApiErrorDatos {
  status?: number;
  mensaje?: string;
  detalles?: unknown;
  correlationId?: string | null;
}

/** Error normalizado de la API (equivale a ApiError de api.model.js). */
export class ApiError extends Error {
  readonly status: number;
  readonly mensaje: string;
  readonly detalles: unknown;
  readonly correlationId: string | null;

  constructor({ status = 0, mensaje = 'Error de red', detalles = null, correlationId = null }: ApiErrorDatos = {}) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status;
    this.mensaje = mensaje;
    this.detalles = detalles;
    this.correlationId = correlationId;
  }
}

export function esApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Texto legible de cualquier error (para mostrar al usuario). */
export function mensajeDe(error: unknown, porDefecto = 'Ocurrió un error.'): string {
  return esApiError(error) ? error.mensaje || porDefecto : porDefecto;
}

export interface Paginacion {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface Pagina<T> {
  data: T[];
  pagination?: Paginacion;
}

export type Respuesta<T> = T[] | Pagina<T> | { data?: T[] } | null | undefined;

/** `lista` de fase2.model.js: acepta un arreglo o `{ data }`. */
export function lista<T>(respuesta: Respuesta<T>): T[] {
  if (Array.isArray(respuesta)) return respuesta;
  return (respuesta as { data?: T[] } | null | undefined)?.data ?? [];
}

export type Cuerpo = Record<string, unknown>;
