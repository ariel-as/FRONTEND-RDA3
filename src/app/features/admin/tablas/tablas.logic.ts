import { Cuerpo, Respuesta, lista } from '../../../core/models/api.models';
import { CampoDialogo, OpcionCampo, Valores } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { etiquetaColumna, fechaLocal, valorConEtiqueta } from '../../../shared/etiquetas';

type Obj = Record<string, unknown>;

export interface ColumnaMeta {
  nombre: string;
  etiqueta?: string;
  tipo?: string;
  requerido?: boolean;
  esId?: boolean;
  autoincremental?: boolean;
  referencia?: string;
  ref?: string;
  tablaReferencia?: string;
  opciones?: unknown[];
  longitudMaxima?: number;
  longitud_maxima?: number;
  longitud?: number;
  patron?: { regex?: string; mensaje?: string };
}

export interface MetaTabla {
  columnas?: ColumnaMeta[];
  columns?: ColumnaMeta[];
  idCampos?: string[];
  modo?: string;
  mode?: string;
  soloLectura?: boolean;
}

export interface EntradaTabla {
  tabla: string;
  grupo: string;
  lectura: boolean;
}

export type OpcionesPorTabla = Record<string, OpcionCampo[]>;

/** Campos que calcula el servidor: no se editan. */
export const CAMPOS_CALCULADOS = new Set(['fechaRegistro', 'fechaCreacion', 'ultimoAcceso', 'fechaFin', 'ingresosTotal', 'fechaAsigna']);

/** Tablas referenciadas que algunos roles no pueden leer: no se piden (evita 403) y el campo muestra el código. */
export const PERMISO_TABLA: Record<string, string> = { usuario: 'usuarios:gestionar', empleado: 'empleados' };

export const columnasDe = (meta: MetaTabla | null | undefined): ColumnaMeta[] => meta?.columnas ?? meta?.columns ?? [];
export const referenciaDe = (c: ColumnaMeta): string => c.referencia || c.ref || c.tablaReferencia || '';
export const idCamposDe = (meta: MetaTabla | null | undefined): string[] => (meta?.idCampos?.length ? meta.idCampos : ['id']);
export const claveFila = (meta: MetaTabla | null | undefined, fila: Obj): string => idCamposDe(meta).map((k) => fila[k]).join('~');

/** Nombre legible de una tabla (`profesional_aliado` → «Profesional aliado»). */
export function nombreTabla(tabla: string): string {
  const t = tabla.replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** `normalizar` de admin-tablas: acepta texto o un objeto con distintos nombres. */
export function normalizarTablas(respuesta: unknown): EntradaTabla[] {
  const r = respuesta as { data?: unknown[]; tablas?: unknown[] } | unknown[] | null;
  const crudo = Array.isArray(r) ? r : (r?.data ?? r?.tablas ?? []);
  return crudo
    .map((e): EntradaTabla => {
      if (typeof e === 'string') return { tabla: e, grupo: 'Otros', lectura: false };
      const o = e as Obj;
      return {
        tabla: String(o['tabla'] ?? o['nombre'] ?? o['id'] ?? ''),
        grupo: String(o['grupo'] ?? o['modulo'] ?? o['moduloNombre'] ?? 'Otros'),
        lectura: o['modo'] === 'lectura' || o['soloLectura'] === true || o['lectura'] === true || o['tipo'] === 'lectura',
      };
    })
    .filter((t) => t.tabla);
}

/** Opciones `{ valor, texto }` de una lista del servidor (acepta los nombres de la referencia). */
export function normalizarOpciones(respuesta: unknown, campo = ''): OpcionCampo[] {
  const r = respuesta as { data?: unknown[]; opciones?: unknown[]; items?: unknown[] } | unknown[] | null;
  const crudo = Array.isArray(r) ? r : (r?.data ?? r?.opciones ?? r?.items ?? []);
  return crudo.map((o) => {
    if (o !== null && typeof o === 'object') {
      const x = o as Obj;
      const valor = String(x['valor'] ?? x['value'] ?? x['id'] ?? '');
      return { valor, texto: String(x['texto'] ?? x['label'] ?? x['descripcion'] ?? x['nombre'] ?? valor) };
    }
    return { valor: String(o), texto: valorConEtiqueta(campo, o) };
  });
}

/** Solo el admin escribe, y solo en tablas de modo CRUD. */
export function puedeEscribirTabla(esAdm: boolean, meta: MetaTabla | null | undefined, lecturaLista = false): boolean {
  if (!esAdm || lecturaLista || meta?.soloLectura === true) return false;
  const modo = String(meta?.modo ?? meta?.mode ?? '').toLowerCase();
  return !modo || modo === 'crud';
}

function tipoCampo(col: ColumnaMeta, tieneOpciones: boolean): CampoDialogo['tipo'] {
  const tipo = String(col.tipo ?? 'String');
  if (tieneOpciones) return 'select';
  if (tipo === 'Int' || tipo === 'Decimal') return 'number';
  if (tipo === 'DateTime' || /fecha|hora/i.test(col.nombre)) {
    if (/hora/i.test(col.nombre)) return 'time';
    return /fechaAutoriza|fechaAnula|ultimoAcceso/i.test(col.nombre) ? 'datetime-local' : 'date';
  }
  const max = Number(col.longitudMaxima ?? col.longitud_maxima ?? col.longitud ?? 0);
  return max >= 200 ? 'textarea' : 'text';
}

/**
 * Formulario dinámico de Tablas, generado desde `/admin/tablas/:tabla/meta`:
 * tipos, requeridos, longitudes, `opciones` como select (estados como select, no texto) y `patron` (cédula o RUC).
 * Las referencias a otras tablas son selects con búsqueda: nunca se pide escribir un código.
 */
export function camposDesdeMeta(meta: MetaTabla, fila: Obj, modo: 'crear' | 'editar', opcionesFk: OpcionesPorTabla, tabla = ''): CampoDialogo[] {
  const ids = idCamposDe(meta);
  const campos: CampoDialogo[] = [];
  for (const col of columnasDe(meta)) {
    if (col.autoincremental && modo === 'crear') continue;
    const esId = Boolean(col.esId) || ids.includes(col.nombre);
    const soloLectura = modo === 'editar' && (esId || CAMPOS_CALCULADOS.has(col.nombre));
    const fk = referenciaDe(col);
    let opciones: OpcionCampo[] | undefined;
    if (Array.isArray(col.opciones) && col.opciones.length) opciones = normalizarOpciones(col.opciones, col.nombre);
    else if (fk) opciones = opcionesFk[fk] ?? [];
    const tipo = tipoCampo(col, Boolean(opciones));
    const bruto = fila[col.nombre];
    let valor: string | number | null = bruto === null || bruto === undefined ? '' : (bruto as string | number);
    if (tipo === 'date') valor = String(valor).slice(0, 10);
    if (tipo === 'datetime-local') valor = String(valor).slice(0, 16);
    if (tipo === 'time') valor = String(valor).slice(0, 5);
    const max = Number(col.longitudMaxima ?? col.longitud_maxima ?? col.longitud ?? 0);
    campos.push({
      nombre: col.nombre,
      etiqueta: etiquetaColumna(col, tabla),
      tipo,
      requerido: Boolean(col.requerido),
      opciones,
      // Las referencias largas llevan buscador; los estados y valores fijos, un select simple.
      buscable: Boolean(fk) && (opciones?.length ?? 0) > 8,
      maxlength: tipo === 'text' || tipo === 'textarea' ? max || undefined : undefined,
      paso: tipo === 'number' ? (col.tipo === 'Decimal' ? '0.01' : '1') : undefined,
      inputmode: tipo === 'number' ? (col.tipo === 'Decimal' ? 'decimal' : 'numeric') : undefined,
      patron: tipo === 'text' ? col.patron?.regex : undefined,
      mensajePatron: tipo === 'text' ? col.patron?.mensaje : undefined,
      valor,
      soloLectura,
      ...seccionDe(col, tipo, Boolean(fk)),
    });
  }
  return campos;
}

/** Sección del formulario dinámico según el tipo de campo (fieldset con título e ícono). */
function seccionDe(col: ColumnaMeta, tipo: CampoDialogo['tipo'], esReferencia: boolean): Pick<CampoDialogo, 'seccion' | 'iconoSeccion'> {
  if (/^(estado|activo|activa)$/i.test(col.nombre) || (Array.isArray(col.opciones) && col.opciones.length === 2)) return { seccion: 'Estado y opciones', iconoSeccion: 'toggles' };
  if (esReferencia) return { seccion: 'Relaciones', iconoSeccion: 'diagram-3' };
  if (tipo === 'date' || tipo === 'time' || tipo === 'datetime-local') return { seccion: 'Fechas y horarios', iconoSeccion: 'calendar3' };
  if (tipo === 'number') return { seccion: 'Valores', iconoSeccion: 'calculator' };
  return { seccion: 'Datos generales', iconoSeccion: 'card-text' };
}

/** `extraerBody`: vacío y no requerido → `null` al editar o se omite al crear; los números van como número. */
export function cuerpoDesdeValores(meta: MetaTabla, valores: Valores, modo: 'crear' | 'editar'): Cuerpo {
  const ids = idCamposDe(meta);
  const cuerpo: Cuerpo = {};
  for (const col of columnasDe(meta)) {
    if (col.autoincremental) continue;
    if (!(col.nombre in valores)) continue;
    const esId = Boolean(col.esId) || ids.includes(col.nombre);
    if (modo === 'editar' && esId) continue;
    const crudo = valores[col.nombre];
    const vacio = crudo === '' || crudo === undefined || crudo === null;
    let valor: unknown = crudo;
    if (vacio) {
      if (col.requerido) continue;
      valor = modo === 'editar' ? null : undefined;
    } else if (col.tipo === 'Int' || col.tipo === 'Decimal') {
      valor = Number(crudo);
    }
    if (valor !== undefined) cuerpo[col.nombre] = valor;
  }
  return cuerpo;
}

/** Texto de una celda: nombre de la opción (no el código), fecha local o etiqueta del valor. */
export function textoCelda(col: ColumnaMeta, valor: unknown, opcionesFk: OpcionesPorTabla): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  const fk = referenciaDe(col);
  if (fk) {
    const o = (opcionesFk[fk] ?? []).find((x) => x.valor === String(valor));
    if (o) return o.texto;
  }
  if (/^(fecha|createdAt|updatedAt)/i.test(col.nombre) || col.tipo === 'DateTime') return fechaLocal(valor);
  if (Array.isArray(col.opciones) && col.opciones.length) {
    const o = normalizarOpciones(col.opciones, col.nombre).find((x) => x.valor === String(valor));
    if (o) return o.texto;
  }
  return valorConEtiqueta(col.nombre, valor);
}

export const filasDe = (respuesta: unknown): Obj[] => lista<Obj>(respuesta as Respuesta<Obj>);
