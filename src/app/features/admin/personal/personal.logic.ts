type Fila = Record<string, unknown>;

export const ESTADO_EMPLEADO: Record<string, string> = { A: 'Activo', I: 'Inactivo' };
export const PATRON_HORA = '^([01]\\d|2[0-3]):[0-5]\\d$';

export const hora = (v: unknown): string => String(v || '').slice(0, 5);
export const nombreEmpleado = (a: Fila): string => {
  const e = a['empleado'];
  if (e && typeof e === 'object') return `${(e as Fila)['nombre'] || ''} ${(e as Fila)['apellido'] || ''}`.trim() || String(a['empleadoId'] ?? '');
  return String(e || a['empleadoId'] || '');
};
export function atrasoTexto(a: Fila): string {
  if (a['atraso'] === true) return 'Sí';
  if (a['atraso'] === false) return 'No';
  if (a['minutosAtraso']) return `${a['minutosAtraso']} min`;
  return a['atraso'] === null || a['atraso'] === undefined ? '' : String(a['atraso']);
}
export const observacionTexto = (a: Fila): string => String(a['observacion'] || (a['falta'] ? 'Falta' : ''));

/** Filtros del reporte: rango válido y cédula opcional de 10 dígitos. */
export function errorFiltros(desde: string, hasta: string, empleado: string): string {
  if (desde && hasta && desde > hasta) return 'La fecha inicial debe ser anterior a la final.';
  if (empleado && !/^\d{10}$/.test(empleado)) return 'La cédula del empleado tiene 10 dígitos.';
  return '';
}

/** Cuerpo de la corrección: horas HH:MM (vacío → null) y observación. */
export function cuerpoCorreccion(v: Record<string, unknown>): Record<string, string | null> {
  const t = (k: string): string | null => (String(v[k] ?? '').trim() ? String(v[k]).trim() : null);
  return { horaEntrada: t('horaEntrada'), horaSalida: t('horaSalida'), observacion: t('observacion') };
}
export const errorCorreccion = (v: Record<string, unknown>): string | null => {
  const e = String(v['horaEntrada'] ?? '');
  const s = String(v['horaSalida'] ?? '');
  return e && s && s < e ? 'La hora de salida debe ser posterior a la de entrada.' : null;
};

/** Mensaje al marcar (admin-asistencia.controller.js). */
export function mensajeMarca(tipo: 'entrada' | 'salida', r: Fila | null): string {
  const h = hora(tipo === 'entrada' ? r?.['horaEntrada'] : r?.['horaSalida']);
  return `${tipo === 'entrada' ? 'Entrada' : 'Salida'} registrada${h ? ` a las ${h}` : ''}.`;
}
