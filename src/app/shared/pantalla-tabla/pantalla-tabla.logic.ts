import { Cuerpo } from '../../core/models/api.models';
import { CAMPOS_CALCULADOS, ColumnaMeta, MetaTabla, columnasDe, idCamposDe } from '../../features/admin/tablas/tablas.logic';
import { CampoDialogo, OpcionCampo } from '../formulario-dialogo/formulario-dialogo.service';

type Obj = Record<string, unknown>;

/** Relación muchos a muchos que se gestiona con casillas dentro del formulario (config.relaciones). */
export interface RelacionTabla {
  tabla: string;
  titulo: string;
  idLocal: string;
  idRemoto: string;
  opcionesTabla: string;
  camposExtra?: Cuerpo;
  /** Filtra las filas de `opcionesTabla` que se ofrecen (por ejemplo solo servicios internos). */
  filtrar?: (fila: Obj) => boolean;
}

/** Subconjunto de la config de `iniciarPantalla` (admin-generico.controller.js). */
export interface ConfigPantallaTabla {
  tabla: string;
  titulo: string;
  columnas?: string[];
  etiquetas?: Record<string, string>;
  defaults?: Record<string, string | number>;
  /** Opciones del select de un campo (reemplazan las de la meta). */
  opciones?: Record<string, OpcionCampo[]>;
  /** Valores fijos de un campo: código → texto. */
  opcionesFijas?: Record<string, Record<string, string>>;
  /** Texto de la celda de una columna. */
  formato?: Record<string, (valor: unknown, fila: Obj) => string>;
  soloLecturaCampos?: string[];
  ocultarCampos?: string[];
  ayudas?: Record<string, string>;
  relaciones?: RelacionTabla[];
  mensajeExito?: string;
  /** Carga propia de filas en lugar de `/admin/tablas/:tabla` (cargarFilas). */
  cargarFilas?: () => Promise<unknown>;
  /** Campos que solo se muestran según otros valores del formulario (alPrepararFormulario). */
  visibleSi?: Record<string, (valores: Record<string, unknown>) => boolean>;
  /** Permiso que habilita escribir (sin él, solo el ADM en tablas CRUD). */
  permisoEscritura?: string | string[];
  puedeCrear?: boolean;
  /** Reemplaza «Eliminar» por otra acción (por ejemplo desactivar); null deja solo «Editar». */
  accionEliminar?: (fila: Obj) => { etiqueta: string; confirmar: string; mensajeExito: string; ejecutar: () => Promise<unknown> } | null;
}

/** Columnas visibles: las pedidas, en ese orden, si existen en la meta. */
export function columnasVista(meta: MetaTabla | null, pedidas?: string[]): ColumnaMeta[] {
  const todas = columnasDe(meta);
  if (!pedidas?.length) return todas;
  return pedidas.map((n) => todas.find((c) => c.nombre === n) ?? { nombre: n });
}

/** Ajusta los campos generados desde la meta con la config de la pantalla. */
export function ajustarCampos(campos: CampoDialogo[], config: ConfigPantallaTabla, modo: 'crear' | 'editar'): CampoDialogo[] {
  return campos
    .filter((c) => !config.ocultarCampos?.includes(c.nombre))
    .map((c) => {
      const x: CampoDialogo = { ...c };
      if (config.etiquetas?.[c.nombre]) x.etiqueta = config.etiquetas[c.nombre];
      const fijas = config.opcionesFijas?.[c.nombre];
      if (fijas) {
        x.tipo = 'select';
        x.opciones = Object.entries(fijas).map(([valor, texto]) => ({ valor, texto }));
      }
      if (config.opciones?.[c.nombre]) {
        x.tipo = 'select';
        x.opciones = config.opciones[c.nombre];
        x.buscable = x.opciones.length > 8;
      }
      if (modo === 'crear' && (x.valor === '' || x.valor === null || x.valor === undefined) && config.defaults?.[c.nombre] !== undefined) x.valor = config.defaults[c.nombre];
      if (config.soloLecturaCampos?.includes(c.nombre)) x.soloLectura = true;
      if (config.ayudas?.[c.nombre]) x.ayuda = config.ayudas[c.nombre];
      if (config.visibleSi?.[c.nombre]) x.visibleSi = config.visibleSi[c.nombre];
      return x;
    });
}

/** Etiqueta legible del registro para confirmaciones. */
export function etiquetaRegistro(fila: Obj): string {
  for (const k of ['nombre', 'descripcion', 'login', 'apellido', 'id']) if (fila[k]) return k === 'nombre' && fila['apellido'] ? `${fila['nombre']} ${fila['apellido']}` : String(fila[k]);
  return '';
}

/** Altas y bajas de una relación a partir de las casillas marcadas antes y después. */
export function diferencias(antes: string[], despues: string[]): { altas: string[]; bajas: string[] } {
  const a = new Set(antes);
  const d = new Set(despues);
  return { altas: [...d].filter((v) => !a.has(v)), bajas: [...a].filter((v) => !d.has(v)) };
}

/** Clave compuesta de una fila de relación para el DELETE (`a~b`). */
export function claveRelacion(meta: MetaTabla | null, rel: RelacionTabla, localId: string, remoto: string): string {
  const campos = meta?.idCampos?.length ? meta.idCampos : [rel.idLocal, rel.idRemoto];
  return campos.map((c) => (c === rel.idLocal ? localId : c === rel.idRemoto ? remoto : '')).join('~');
}

/** cambiarEstadoTabla: reenvía la fila completa (sin ids ni calculados) con el estado nuevo. */
export function cuerpoCambioEstado(meta: MetaTabla | null, fila: Obj, estado: string): Cuerpo {
  const ids = idCamposDe(meta);
  const cuerpo: Cuerpo = {};
  for (const col of columnasDe(meta)) {
    if (col.autoincremental || CAMPOS_CALCULADOS.has(col.nombre) || ids.includes(col.nombre)) continue;
    cuerpo[col.nombre] = fila[col.nombre] ?? null;
  }
  cuerpo['estado'] = estado;
  return cuerpo;
}
