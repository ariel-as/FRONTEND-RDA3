type Fila = Record<string, unknown>;

export interface DiaHorario { dia: string; abierto: boolean; apertura: string; cierre: string }

export const NUMERICOS = new Set(['aforoMax', 'porcentajeIva']);

export const diasDe = (filas: Fila[]): DiaHorario[] =>
  filas.map((d) => ({ dia: String(d['dia'] ?? ''), abierto: d['abierto'] !== 'N', apertura: String(d['horaApertura'] || '').slice(0, 5), cierre: String(d['horaCierre'] || '').slice(0, 5) }));

/** Cuerpo de PUT /admin/gimnasio/horario: cerrado → horas null. */
export const cuerpoHorario = (dias: DiaHorario[]): Fila[] =>
  dias.map((d) => ({ dia: d.dia, abierto: d.abierto ? 'S' : 'N', horaApertura: d.abierto ? d.apertura || null : null, horaCierre: d.abierto ? d.cierre || null : null }));

/** Índice del primer día abierto sin horas o con la apertura después del cierre (-1 si todo bien). */
export const diaIncompleto = (dias: DiaHorario[]): number => dias.findIndex((d) => d.abierto && (!d.apertura || !d.cierre || d.apertura >= d.cierre));

/** Cuerpo de PUT /admin/gimnasio: sin vacíos, números como número y textos recortados. */
export function cuerpoGimnasio(v: Record<string, unknown>): Fila {
  const cuerpo: Fila = {};
  for (const [k, x] of Object.entries(v)) {
    if (x === '' || x === null || x === undefined) continue;
    cuerpo[k] = NUMERICOS.has(k) ? Number(x) : String(x).trim();
  }
  return cuerpo;
}
