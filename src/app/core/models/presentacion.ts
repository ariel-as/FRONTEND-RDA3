// presentacion.model.js: imágenes y textos de respaldo del catálogo. Las imágenes viven en public/img.
const PRODUCTOS: Record<string, string> = {
  PF0001: 'productos/whey-protein.jpg',
  PF0002: 'productos/whey-protein-2lb-chocolate.jpg',
  PF0003: 'productos/creatina.jpg',
  PF0004: 'productos/barra-proteica.jpg',
  PF0005: 'productos/short-deportivo.jpg',
  PF0006: 'productos/short-gymshark.jpg',
  PF0007: 'productos/buzo-compresion.jpg',
  PF0008: 'productos/straps.jpg',
  PF0009: 'productos/munequeras.jpg',
  PF0010: 'productos/cinturon-cuero.jpg',
};
export const IMAGEN_GENERICA = 'img/productos/generico.svg';
export const productoDestacado = new Set(['PF0001', 'PF0002', 'PF0003']);

export const rutaImagen = (relativa: string): string => `img/${relativa}`;
export const imagenProducto = (id: unknown): string => PRODUCTOS[String(id)] ?? 'productos/generico.svg';
export const imagenPlan = (id: unknown): string =>
  ({ MI1: 'gimnasio/pesas.jpg', MI2: 'gimnasio/cardio.jpg', MI3: 'gimnasio/hero-gimnasio.jpg' })[String(id)] ?? 'gimnasio/pesas.jpg';
export const imagenClase = (id: unknown): string =>
  ({ '1': 'clases/boxeo.jpg', '2': 'clases/bailoterapia.jpg' })[String(id)] ?? 'gimnasio/hero-gimnasio.jpg';
export const imagenServicio = (id: unknown): string =>
  ({
    PES: 'gimnasio/pesas.jpg', CAR: 'gimnasio/cardio.jpg', BOX: 'clases/boxeo.jpg',
    BAI: 'clases/bailoterapia.jpg', RUT: 'gimnasio/hero-gimnasio.jpg', NUT: 'gimnasio/nutricion.jpg',
  })[String(id)] ?? 'gimnasio/hero-gimnasio.jpg';

const ENTRENADORES: Record<string, { imagen: string; descripcion: string }> = {
  '1700000019': { imagen: 'clases/boxeo.jpg', descripcion: 'Especialista en boxeo, enfocado en técnica y acondicionamiento físico.' },
  '1700000027': { imagen: 'clases/bailoterapia.jpg', descripcion: 'Instructora de bailoterapia con rutinas dinámicas y de alta energía.' },
  '1700000035': { imagen: 'gimnasio/pesas.jpg', descripcion: 'Entrenador de rutinas personalizadas según tu nivel y objetivos.' },
};
// Imagen acorde a la especialidad; sin coincidencia no se presta la foto de otro entrenador.
const POR_ESPECIALIDAD: [RegExp, string][] = [
  [/box/i, 'clases/boxeo.jpg'], [/bail|danza|baile/i, 'clases/bailoterapia.jpg'],
  [/rutin|pesa|fuerza|muscul/i, 'gimnasio/pesas.jpg'], [/cardio/i, 'gimnasio/cardio.jpg'], [/nutri/i, 'gimnasio/nutricion.jpg'],
];

export function presentacionEntrenador(id: unknown, especialidad = ''): { imagen: string | null; descripcion: string } {
  const fijo = ENTRENADORES[String(id)];
  if (fijo) return fijo;
  return { imagen: POR_ESPECIALIDAD.find(([r]) => r.test(String(especialidad)))?.[1] ?? null, descripcion: '' };
}

export const DESCRIPCION_SERVICIO: Record<string, string> = {
  PES: 'Zona de pesas con máquinas y área libre de entrenamiento.',
  CAR: 'Máquinas de cardio para trabajar resistencia.',
  BOX: 'Clase dirigida en el segundo piso del gimnasio.',
  BAI: 'Clase de baile que se realiza con entrenador.',
  RUT: 'Rutinas indicadas según nivel: principiante, intermedio o avanzado.',
  NUT: 'Evaluación, análisis personalizado y asesoría nutricional mediante cita.',
};

export function descripcionServicio(s: { id?: unknown; codigo?: unknown; nombre?: unknown; descripcion?: unknown } = {}): string {
  const descripcion = String(s.descripcion ?? '').trim();
  const nombre = String(s.nombre ?? '').trim();
  if (descripcion && descripcion.toLocaleLowerCase('es') !== nombre.toLocaleLowerCase('es')) return descripcion;
  return DESCRIPCION_SERVICIO[String(s.id ?? s.codigo)] ?? '';
}

export const etiquetaIva = (porcentaje: unknown): string => (Number(porcentaje ?? 1) === 0 ? 'IVA 0%' : 'IVA incluido');
export const formatearPrecio = (valor: unknown): string => `$${Number(valor || 0).toFixed(2)}`;
/** Solo imágenes https de productos (imagenUrl); si no, se usa la imagen fija. */
export const urlImagenValida = (url: unknown): string | null => (typeof url === 'string' && /^https:\/\/\S+$/i.test(url.trim()) ? url.trim() : null);

/** Fecha corta en UTC (las fechas de inscripción y rutina vienen sin hora). */
export function fechaCorta(valor: unknown): string {
  if (!valor) return '-';
  const f = new Date(String(valor));
  return Number.isNaN(f.getTime()) ? String(valor) : f.toLocaleDateString('es-EC', { timeZone: 'UTC' });
}
