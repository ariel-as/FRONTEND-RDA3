import { EstadoVista, esClaveEstado, estadoDeTexto } from '../estados';
import { etiquetaColumna, valorConEtiqueta } from '../etiquetas';

/** Un valor ya listo para mostrar: texto, insignia de estado o monto alineado a la derecha. */
export interface ValorDetalle {
  texto: string;
  insignia?: EstadoVista;
  monto?: boolean;
}

export interface CampoDetalle extends ValorDetalle {
  etiqueta: string;
}

export interface ColumnaDetalle {
  etiqueta: string;
  monto: boolean;
}

export type SeccionDetalle =
  | { tipo: 'campos'; titulo: string; campos: CampoDetalle[]; tarjeta: boolean }
  | { tipo: 'tabla'; titulo: string; columnas: ColumnaDetalle[]; filas: ValorDetalle[][] }
  /** Arreglo de valores simples; `texto` vacío = «Sin registros». */
  | { tipo: 'lista'; titulo: string; texto: string };

type Registro = Record<string, unknown>;

const MAX_COLUMNAS = 6;
const RE_MONTO = /^(monto|total|subtotal|saldo|precio|costo|valor|ingresos)/i;
const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_FECHA_HORA = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;
const RE_POCO_UTIL = /^(createdAt|updatedAt|fechaCreacion|fechaActualizacion|ultimoAcceso|observaci|nota|clave|hash|token)/i;
const VALORES: Record<string, Record<string, string>> = {
  metodo: { EF: 'Efectivo', TR: 'Transferencia', NC: 'Nota de crédito' },
  canal: { W: 'Web', L: 'Local' },
};
const SI_NO: Record<string, string> = { S: 'Sí', N: 'No', true: 'Sí', false: 'No' };

const esObjeto = (v: unknown): v is Registro => v !== null && typeof v === 'object' && !Array.isArray(v);
const vacio = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** Etiqueta legible; el id se muestra como «N.º». */
export function etiquetaDetalle(clave: string): string {
  if (clave === 'id') return 'N.º';
  if (clave === 'metodoPago') return 'Método de pago';
  return etiquetaColumna({ nombre: clave });
}

/** Campos técnicos que no se muestran: «_x», claves foráneas «xId» y duplicados «xNombre» cuando existe «x». */
export function esCampoOculto(clave: string, registro: Registro = {}): boolean {
  if (clave.startsWith('_')) return true;
  if (/[a-z0-9]Id$/.test(clave)) return true;
  const base = /^(.+)(Nombre|Texto|Descripcion)$/.exec(clave)?.[1];
  return !!base && base in registro && !esObjeto(registro[base]) && !Array.isArray(registro[base]);
}

/** $1,234.50 (−$5.00 para negativos). */
export function formatoMonto(valor: number): string {
  const texto = Math.abs(valor).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${valor < 0 ? '-' : ''}$${texto}`;
}

/** YYYY-MM-DD → dd/mm/aaaa; con hora → dd/mm/aaaa hh:mm en America/Guayaquil. Otro texto queda igual. */
export function formatoFecha(valor: string): string {
  if (RE_FECHA.test(valor)) {
    const [a, m, d] = valor.split('-');
    return `${d}/${m}/${a}`;
  }
  if (!RE_FECHA_HORA.test(valor)) return valor;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Guayaquil', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(fecha).map((p) => [p.type, p.value]),
  );
  return `${partes['day']}/${partes['month']}/${partes['year']} ${partes['hour']}:${partes['minute']}`;
}

/** Valor primitivo → texto legible, con insignia para estados y alineación para montos. */
export function formatearValor(clave: string, valor: unknown, registro: Registro = {}): ValorDetalle {
  if (vacio(valor)) return { texto: '—' };
  if (esClaveEstado(clave)) {
    const nombre = registro[`${clave}Nombre`] ?? registro[`${clave}Texto`];
    const texto = vacio(nombre) ? valorConEtiqueta(clave, valor) : String(nombre);
    const insignia = estadoDeTexto(texto, clave);
    return insignia ? { texto: insignia.texto, insignia } : { texto };
  }
  if (RE_MONTO.test(clave) && typeof valor !== 'boolean' && Number.isFinite(Number(valor))) {
    return { texto: formatoMonto(Number(valor)), monto: true };
  }
  const crudo = String(valor);
  const mapa = Object.entries(VALORES).find(([prefijo]) => clave.toLowerCase().startsWith(prefijo))?.[1];
  if (mapa?.[crudo]) return { texto: mapa[crudo] };
  if (typeof valor === 'boolean' || crudo === 'S' || crudo === 'N') return { texto: SI_NO[crudo] };
  if (typeof valor === 'string') return { texto: formatoFecha(valorConEtiqueta(clave, valor)) };
  return { texto: valorConEtiqueta(clave, valor) };
}

/** Nombre corto de un objeto: nombre + apellido, descripción, número…; «(titular)» si es el titular. */
export function resumenObjeto(obj: unknown): string {
  if (!esObjeto(obj)) return vacio(obj) ? '' : formatearValor('', obj).texto;
  const nombre = [obj['nombre'] ?? obj['nombres'], obj['apellido'] ?? obj['apellidos']].filter((v) => !vacio(v)).join(' ');
  const anidado = Object.values(obj).find(esObjeto);
  const base = nombre
    || ['descripcion', 'titulo', 'numero', 'codigo', 'login', 'correo'].map((k) => obj[k]).find((v) => !vacio(v) && !esObjeto(v))
    || (anidado ? resumenObjeto(anidado) : '')
    || obj['id'];
  const titular = obj['esTitular'] === 'S' || obj['esTitular'] === true ? ' (titular)' : '';
  return vacio(base) ? '' : `${String(base)}${titular}`;
}

/** Texto resumido de un arreglo: «Cliente Navidad (titular), Navidad Cliente». */
export function resumenArreglo(arreglo: unknown[]): string {
  const textos = arreglo.map(resumenObjeto).filter(Boolean);
  return textos.length ? textos.join(', ') : '—';
}

/** Valor de una celda o de un campo de tarjeta: los anidados se resumen en texto. */
function valorAnidado(clave: string, valor: unknown, registro: Registro): ValorDetalle {
  if (Array.isArray(valor)) return { texto: resumenArreglo(valor) };
  if (esObjeto(valor)) return { texto: resumenObjeto(valor) || '—' };
  return formatearValor(clave, valor, registro);
}

function camposDe(obj: Registro, incluirId: boolean): CampoDetalle[] {
  return Object.entries(obj)
    .filter(([k]) => !esCampoOculto(k, obj) && (incluirId || k !== 'id'))
    .map(([k, v]) => ({ etiqueta: etiquetaDetalle(k), ...valorAnidado(k, v, obj) }));
}

/** Hasta 6 columnas útiles: sin ocultas, sin columnas vacías y con las de auditoría al final. */
export function columnasUtiles(filas: Registro[]): string[] {
  const claves: string[] = [];
  for (const f of filas) for (const k of Object.keys(f)) if (!claves.includes(k)) claves.push(k);
  const utiles = claves.filter((k) => filas.some((f) => !esCampoOculto(k, f) && !vacio(f[k]) && !(Array.isArray(f[k]) && !(f[k] as unknown[]).length)));
  const elegidas = [...utiles]
    .sort((a, b) => Number(RE_POCO_UTIL.test(a)) - Number(RE_POCO_UTIL.test(b)))
    .slice(0, MAX_COLUMNAS);
  return utiles.filter((k) => elegidas.includes(k));
}

function seccionArreglo(clave: string, arreglo: unknown[]): SeccionDetalle {
  const titulo = `${etiquetaDetalle(clave)} (${arreglo.length})`;
  const objetos = arreglo.filter(esObjeto);
  if (!objetos.length) {
    return { tipo: 'lista', titulo, texto: arreglo.filter((v) => !vacio(v)).map((v) => formatearValor(clave, v).texto).join(', ') };
  }
  const claves = columnasUtiles(objetos);
  return {
    tipo: 'tabla',
    titulo,
    columnas: claves.map((k) => ({ etiqueta: etiquetaDetalle(k), monto: objetos.some((f) => !!valorAnidado(k, f[k], f).monto) })),
    filas: objetos.map((f) => claves.map((k) => valorAnidado(k, f[k], f))),
  };
}

/** Arma las secciones del detalle: «Datos generales», una tarjeta por objeto anidado y una tabla por arreglo. */
export function seccionesDeDetalle(datos: unknown): SeccionDetalle[] {
  if (Array.isArray(datos)) return [seccionArreglo('registros', datos)];
  if (!esObjeto(datos)) return [];
  const generales: CampoDetalle[] = [];
  const tarjetas: SeccionDetalle[] = [];
  const arreglos: SeccionDetalle[] = [];
  for (const [clave, valor] of Object.entries(datos)) {
    if (esCampoOculto(clave, datos)) continue;
    if (Array.isArray(valor)) arreglos.push(seccionArreglo(clave, valor));
    else if (esObjeto(valor)) {
      const campos = camposDe(valor, false);
      if (campos.length) tarjetas.push({ tipo: 'campos', titulo: etiquetaDetalle(clave), campos, tarjeta: true });
    } else generales.push({ etiqueta: etiquetaDetalle(clave), ...formatearValor(clave, valor, datos) });
  }
  const principal = generales.length ? [{ tipo: 'campos' as const, titulo: 'Datos generales', campos: generales, tarjeta: false }] : [];
  return [...principal, ...tarjetas, ...arreglos];
}
