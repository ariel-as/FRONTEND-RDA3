// Estados que usa la referencia (H2: los códigos internos se muestran con su nombre).
export type Variante = 'exito' | 'error' | 'advertencia' | 'info' | 'neutro';

export interface EstadoVista {
  texto: string;
  variante: Variante;
  icono: string;
}

export type TipoEstado =
  | 'lote' | 'compra' | 'inscripcion' | 'inscripcionCliente' | 'producto' | 'pedido' | 'pedidoCliente'
  | 'venta' | 'nota' | 'factura' | 'mensaje' | 'clase' | 'horario' | 'plan' | 'servicio' | 'personal' | 'catalogo';

const ICONOS: Record<Variante, string> = {
  exito: 'check-circle-fill',
  error: 'x-circle-fill',
  advertencia: 'exclamation-triangle-fill',
  info: 'info-circle-fill',
  neutro: 'dash-circle-fill',
};

type Mapa = Record<string, [string, Variante]>;

const MAPAS: Record<TipoEstado, Mapa> = {
  // Lotes: D/A/B/C. `C` tiene dos casos (ver resolverEstado): caducado pendiente de baja o dado de baja.
  lote: { D: ['Disponible', 'exito'], A: ['Agotado', 'neutro'], B: ['Bloqueado', 'advertencia'], C: ['Caducado – pendiente de baja', 'error'] },
  compra: { P: ['Pendiente', 'advertencia'], A: ['Autorizada', 'info'], M: ['Recibida parcialmente', 'info'], R: ['Recibida completa', 'exito'], X: ['Anulada', 'error'] },
  inscripcion: { P: ['Pendiente de pago', 'advertencia'], A: ['Activa', 'exito'], V: ['Vencida o sin ingresos', 'neutro'], S: ['Suspendida', 'advertencia'], X: ['Anulada', 'error'] },
  inscripcionCliente: { P: ['Pendiente de pago (paga en recepción)', 'advertencia'], A: ['Activa', 'exito'], V: ['Vencida', 'neutro'], S: ['Suspendida', 'advertencia'], X: ['Anulada', 'error'] },
  producto: { A: ['A la venta', 'exito'], P: ['Pendiente', 'advertencia'], I: ['Inactivo', 'neutro'] },
  pedido: { P: ['Pendiente de pago', 'advertencia'], R: ['Pago reportado, por verificar', 'info'], C: ['Pagado', 'exito'], E: ['Entregado', 'exito'], X: ['Cancelado', 'error'] },
  pedidoCliente: { P: ['Pendiente de pago', 'advertencia'], R: ['Pago reportado: estamos verificándolo', 'info'], C: ['Pagado: listo para retirar en el gimnasio', 'exito'], E: ['Entregado', 'exito'], X: ['Cancelado', 'error'] },
  venta: { C: ['Completada', 'exito'], X: ['Anulada', 'error'] },
  nota: { E: ['Emitida', 'info'], U: ['Usada', 'neutro'], X: ['Anulada', 'error'] },
  // Factura: el código se deduce con `codigoFactura` (E emitida, A anulada, P pendiente de número).
  factura: { E: ['Emitida', 'exito'], A: ['Anulada', 'error'], P: ['Pendiente de número', 'advertencia'] },
  mensaje: { P: ['Pendiente', 'advertencia'], R: ['Respondido', 'exito'] },
  clase: { A: ['Activa', 'exito'], S: ['Suspendida', 'advertencia'] },
  horario: { A: ['Activo', 'exito'], S: ['Suspendido', 'advertencia'] },
  plan: { A: ['Activo', 'exito'], I: ['Inactivo', 'neutro'] },
  servicio: { A: ['Activo', 'exito'], S: ['Suspendido', 'advertencia'] },
  personal: { A: ['Activo', 'exito'], I: ['Inactivo', 'neutro'] },
  catalogo: { A: ['Activo', 'exito'], I: ['Inactivo', 'neutro'] },
};

export interface ExtrasEstado {
  /** Lote `C` sin unidades disponibles = "Caducado – dado de baja". */
  cantidadDisponible?: number | string | null;
  /** Texto del servidor (por ejemplo `estadoNombre` de una factura) que tiene prioridad. */
  texto?: string | null;
}

/** Código → texto, variante e ícono. Un código desconocido se muestra tal cual, como estado neutro. */
export function resolverEstado(tipo: TipoEstado, codigo: string | null | undefined, extras: ExtrasEstado = {}): EstadoVista {
  const clave = String(codigo ?? '');
  if (tipo === 'lote' && clave === 'C' && !(Number(extras.cantidadDisponible) > 0)) {
    return { texto: 'Caducado – dado de baja', variante: 'neutro', icono: ICONOS.neutro };
  }
  const [texto, variante] = MAPAS[tipo][clave] ?? [clave || 'Sin estado', 'neutro' as Variante];
  return { texto: extras.texto || texto, variante, icono: ICONOS[variante] };
}

interface FacturaEstado {
  estadoNombre?: string;
  estado?: string;
  numeroSri?: unknown;
  numSri?: unknown;
  sri?: { numero?: unknown };
  numComprobante?: unknown;
  claveAcceso?: unknown;
}

/** estadoFactura de factura.controller.js. */
export function codigoFactura(f: FacturaEstado | null | undefined): string {
  if (f?.estado === 'A') return 'A';
  if (f?.numeroSri || f?.numSri || f?.sri?.numero || (f?.numComprobante && f?.claveAcceso)) return 'E';
  return 'P';
}

export function estadoDeFactura(f: FacturaEstado | null | undefined): EstadoVista {
  return resolverEstado('factura', codigoFactura(f), { texto: f?.estadoNombre });
}

/** Columnas que se pintan como insignia aunque la pantalla no lo pida (tablas, Tablas genérico y detalles). */
const CLAVES_ESTADO = /^(estado|activo|activa|habilitado|vigente|situacion|leida)$/i;
export const esClaveEstado = (clave: string): boolean => CLAVES_ESTADO.test(clave);

// Texto → variante. El orden importa: «Inactivo» antes que «Activo», «Recibida parcialmente» antes que «Recibida».
const REGLAS_TEXTO: [RegExp, Variante][] = [
  [/^(inactiv|desactiv|deshabilit|vencid|agotad|usad|le[ií]d|no caduca|no$|sin estado|caducado . dado de baja)/, 'neutro'],
  [/^(anulad|cancelad|rechazad|caduc[oó] hace|caducad|sin stock|eliminad)/, 'error'],
  [/(pendiente|suspendid|bloquead|por vencer|caduca hoy|caduca en|stock m[ií]nimo|parcial)/, 'advertencia'],
  [/(reportad|por verificar|autorizad|nuev|emitid|en proceso)/, 'info'],
  [/^(activ|disponible|complet|pagad|entregad|respondid|recibid|a la venta|vigente|aprobad|cobrad|abiert|s[ií]$)/, 'exito'],
];

const CODIGOS_GENERICOS: Record<string, string> = {
  A: 'Activo', I: 'Inactivo', S: 'Activo', N: 'Inactivo', P: 'Pendiente', X: 'Anulado', V: 'Vencido', R: 'Pago reportado', C: 'Completado', E: 'Entregado',
  true: 'Activo', false: 'Inactivo',
};

/**
 * Insignia de una celda de estado a partir del texto que ya se muestra (o del código A/I, S/N).
 * Devuelve null si el valor está vacío: la celda muestra «—».
 */
export function estadoDeTexto(valor: unknown, clave = 'estado'): EstadoVista | null {
  if (valor === null || valor === undefined) return null;
  let texto = String(valor).trim();
  if (!texto || texto === '—') return null;
  // S/N solo es «Activo/Inactivo» en columnas de activo; en «estado», S es Suspendido.
  if (/^estado$/i.test(clave) && texto === 'S') texto = 'Suspendido';
  else if (CODIGOS_GENERICOS[texto]) texto = CODIGOS_GENERICOS[texto];
  if (/^le[ií]da$/i.test(clave) && /^(Activo|Inactivo)$/.test(texto)) texto = texto === 'Activo' ? 'Leída' : 'Nueva';
  const t = texto.toLowerCase();
  const variante = REGLAS_TEXTO.find(([re]) => re.test(t))?.[1] ?? 'neutro';
  return { texto, variante, icono: ICONOS[variante] };
}
