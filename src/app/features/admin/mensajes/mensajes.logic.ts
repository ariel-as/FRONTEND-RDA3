export const ESTADOS_MENSAJE: Record<string, string> = { P: 'Pendiente', R: 'Respondido' };

/** Solo los pendientes se pueden marcar como respondidos. */
export const puedeResponderse = (m: Record<string, unknown>): boolean => m['estado'] !== 'R';

/** Enlace seguro `mailto:`/`tel:` (vacío si no hay dato o trae caracteres que no corresponden). */
export function enlaceContacto(tipo: 'mailto' | 'tel', valor: unknown): string {
  const v = String(valor ?? '').trim();
  if (!v || /[\s<>"']/.test(v)) return '';
  return `${tipo}:${v}`;
}
