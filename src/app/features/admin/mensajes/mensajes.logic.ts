export const ESTADOS_MENSAJE: Record<string, string> = { P: 'Pendiente', R: 'Respondido' };

/** Solo los pendientes se pueden marcar como respondidos. */
export const puedeResponderse = (m: Record<string, unknown>): boolean => m['estado'] !== 'R';

/** Enlace seguro `mailto:`/`tel:` (vacío si no hay dato o trae caracteres que no corresponden). */
export function enlaceContacto(tipo: 'mailto' | 'tel', valor: unknown): string {
  const v = String(valor ?? '').trim();
  if (!v || /[\s<>"']/.test(v)) return '';
  return `${tipo}:${v}`;
}

/** `mailto:` para responder: asunto «Re: Planeta Fitness» y el mensaje original citado (vacío si no hay un correo válido). */
export function correoRespuesta(m: Record<string, unknown>): string {
  const base = enlaceContacto('mailto', m['correo']);
  if (!base) return '';
  const citado = String(m['mensaje'] ?? '').split(/\r?\n/).map((l) => `> ${l}`).join('\n');
  const cuerpo = `\n\n${String(m['nombre'] ?? 'El cliente')} escribió:\n${citado}`;
  return `${base}?subject=${encodeURIComponent('Re: Planeta Fitness')}&body=${encodeURIComponent(cuerpo)}`;
}
