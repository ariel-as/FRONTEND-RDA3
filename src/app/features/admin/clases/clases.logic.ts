import { OpcionCampo } from '../../../shared/formulario-dialogo/formulario-dialogo.service';

type Fila = Record<string, unknown>;

export const ESTADO_CLASE: Record<string, string> = { A: 'Activa', S: 'Suspendida' };
export const ESTADO_HORARIO: Record<string, string> = { A: 'Activo', S: 'Suspendido' };

export const textoHorario = (h: Fila): string => `${h['dia'] || ''} ${h['horaInicio'] || ''}-${h['horaFin'] || ''}`.trim();

/** Mapa id → texto; si el texto está vacío se usa el id. */
export function mapaDe(filas: Fila[], texto: (f: Fila) => string): Map<string, string> {
  return new Map(filas.map((f) => [String(f['id']), texto(f) || String(f['id'])]));
}

export function opcionesDe(filas: Fila[], texto: (f: Fila) => string): OpcionCampo[] {
  return filas.map((f) => ({ valor: String(f['id']), texto: texto(f) || String(f['id']) }));
}
