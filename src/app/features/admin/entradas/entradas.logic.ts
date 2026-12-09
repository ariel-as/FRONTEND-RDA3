import { OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { opcionesDeClientes } from '../../../shared/opciones-clientes';

type Fila = Record<string, unknown>;

/** Las sugerencias de clientes se piden desde este número de caracteres. */
export const MIN_BUSQUEDA = 3;
/** Espera (ms) entre la última tecla y la búsqueda de clientes. */
export const ESPERA_BUSQUEDA = 300;
/** Entradas por página en el historial. */
export const POR_PAGINA_HISTORIAL = 20;

const texto = (v: unknown): string => (v === null || v === undefined ? '' : String(v)).trim();
const objeto = (v: unknown): Fila | null => (typeof v === 'object' && v ? (v as Fila) : null);

/** Sugerencias del combobox: «Nombre Apellido — cédula». */
export function sugerenciasClientes(respuesta: unknown): OpcionCombo[] {
  return opcionesDeClientes(respuesta).map((o) => ({ valor: o.valor, texto: o.texto === o.valor ? o.valor : `${o.texto} — ${o.valor}` }));
}

/** ¿Hay que pedir sugerencias para este texto? */
export const buscaSugerencias = (t: string): boolean => t.trim().length >= MIN_BUSQUEDA;

/** Cédula que se consulta: la elegida en la lista o, si no hay, la escrita. */
export const cedulaAConsultar = (elegida: string, escrita: string): string => elegida.trim() || escrita.trim();

/** Nombre del cliente de una entrada (objeto con nombre y apellido, texto o la cédula). */
export function clienteEntrada(e: Fila): string {
  const c = objeto(e['cliente']);
  if (c) return `${texto(c['nombre'])} ${texto(c['apellido'])}`.trim() || cedulaEntrada(e);
  return texto(e['cliente']) || `${texto(e['nombre'])} ${texto(e['apellido'])}`.trim() || cedulaEntrada(e);
}

export function cedulaEntrada(e: Fila): string {
  const c = objeto(e['cliente']);
  return texto(e['clienteId']) || texto(e['cedula']) || texto(c?.['cedula']) || texto(c?.['id']);
}

/** Plan o inscripción con la que entró (o «Pase diario» si no tiene inscripción). */
export function planEntrada(e: Fila): string {
  const m = objeto(e['membresia']) ?? objeto(e['plan']);
  const plan = texto(m?.['nombre']) || texto(e['plan']) || texto(e['membresia']);
  const id = texto(e['inscripcionId']);
  if (plan && id) return `${plan} (#${id})`;
  if (plan) return plan;
  return id ? `Inscripción #${id}` : 'Pase diario';
}

export function claseEntrada(e: Fila): string {
  const c = objeto(e['clase']);
  return texto(c?.['nombre']) || texto(e['clase']) || (texto(e['claseId']) ? `Clase ${texto(e['claseId'])}` : '');
}

/** Hora `HH:MM` de un valor `HH:MM[:SS]` o de una fecha ISO con hora. */
export function horaCorta(v: unknown): string {
  const m = /(?:^|T|\s)(\d{2}):(\d{2})/.exec(texto(v));
  return m ? `${m[1]}:${m[2]}` : '';
}

export const ingresoEntrada = (e: Fila): string => horaCorta(e['horaIngreso'] ?? e['fechaHoraIngreso'] ?? e['ingreso']);
export const salidaEntrada = (e: Fila): string => horaCorta(e['horaSalida'] ?? e['fechaHoraSalida'] ?? e['salida']);

const minutos = (h: string): number | null => {
  const m = /^(\d{2}):(\d{2})$/.exec(h);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Duración entre dos horas `HH:MM` («1 h 05 min», «45 min»); vacía si falta alguna. */
export function duracion(ingreso: string, salida: string): string {
  const a = minutos(ingreso);
  const b = minutos(salida);
  if (a === null || b === null || b < a) return '';
  const total = b - a;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** Filtro en pantalla del historial: cliente, cédula, plan o clase. */
export function filtrarHistorial(filas: Fila[], q: string): Fila[] {
  const t = q.trim().toLowerCase();
  if (!t) return filas;
  return filas.filter((e) => [clienteEntrada(e), cedulaEntrada(e), planEntrada(e), claseEntrada(e)].some((v) => v.toLowerCase().includes(t)));
}

/** ¿El pase diario ya dejó registrada la entrada? (la API devuelve la entrada creada). */
export const paseConEntrada = (pase: Fila | null | undefined): boolean => Boolean(pase && (pase['horaIngreso'] || pase['fechaHoraIngreso']));
