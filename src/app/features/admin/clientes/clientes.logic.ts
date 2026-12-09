import { cedulaEcuatorianaValida } from '../../../shared/validators';
import { CampoDialogo } from '../../../shared/formulario-dialogo/formulario-dialogo.service';

type Fila = Record<string, unknown>;

export const NIVELES_CLIENTE = [{ valor: '', texto: 'Sin nivel' }, { valor: 'PRI', texto: 'Principiante' }, { valor: 'INT', texto: 'Intermedio' }, { valor: 'AVA', texto: 'Avanzado' }];
export const CONSUMIDOR_FINAL = '9999999999';

export const idCliente = (c: Fila): string => String(c['cedula'] || c['id'] || '');
export const nombrePersona = (c: Fila): string => `${c['nombre'] || ''} ${c['apellido'] || ''}`.trim() || idCliente(c);
export const esProtegido = (c: Fila): boolean => idCliente(c) === CONSUMIDOR_FINAL;
export const nivelCliente = (c: Fila): string => (esProtegido(c) ? 'No aplica' : String(c['nivel'] || NIVELES_CLIENTE.find((n) => n.valor && n.valor === c['nivelId'])?.texto || c['nivelId'] || 'Sin nivel'));

/** Mismos campos de camposCliente(): la cédula solo al crear. */
export function camposCliente(c: Fila = {}): CampoDialogo[] {
  const s = (k: string): string => String(c[k] ?? '');
  const extra = { seccion: 'Datos adicionales (opcional)', iconoSeccion: 'card-list' };
  return [
    ...(c['id'] || c['cedula'] ? [] : [{ nombre: 'cedula', etiqueta: 'Cédula', requerido: true, maxlength: 10, inputmode: 'numeric', patron: '^\\d{10}$', mensajePatron: 'La cédula tiene 10 dígitos.', ayuda: '10 dígitos, cédula ecuatoriana válida.' } as CampoDialogo]),
    { nombre: 'nombre', etiqueta: 'Nombres', requerido: true, maxlength: 60, valor: s('nombre') },
    { nombre: 'apellido', etiqueta: 'Apellidos', requerido: true, maxlength: 60, valor: s('apellido') },
    { nombre: 'telefono', etiqueta: 'Teléfono', tipo: 'tel', inputmode: 'tel', maxlength: 10, valor: s('telefono'), patron: '^09\\d{8}$', mensajePatron: 'El teléfono tiene 10 dígitos y empieza con 09.', ayuda: '10 dígitos, empieza con 09.' },
    { nombre: 'correo', etiqueta: 'Correo', tipo: 'email', maxlength: 120, valor: s('correo') },
    { nombre: 'nivelId', etiqueta: 'Nivel', tipo: 'select', opciones: NIVELES_CLIENTE, valor: s('nivelId') },
    { nombre: 'esEstudiante', etiqueta: '¿Es estudiante?', tipo: 'select', opciones: [{ valor: 'N', texto: 'No' }, { valor: 'S', texto: 'Sí' }], valor: s('esEstudiante') || 'N' },
    { ...extra, nombre: 'ruc', etiqueta: 'RUC', maxlength: 13, inputmode: 'numeric', patron: '^\\d{13}$', mensajePatron: 'El RUC tiene 13 dígitos.', ayuda: 'Solo si necesita factura con RUC', placeholder: 'Ej.: 1712345678001', valor: s('ruc') },
    { ...extra, nombre: 'direccion', etiqueta: 'Dirección', maxlength: 200, valor: s('direccion') },
    { ...extra, nombre: 'sector', etiqueta: 'Sector', maxlength: 100, placeholder: 'Ej.: La Carolina', valor: s('sector') },
    { ...extra, nombre: 'fechaNacimiento', etiqueta: 'Fecha de nacimiento', tipo: 'date', maxFecha: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' }), valor: s('fechaNacimiento').slice(0, 10) },
  ];
}

/** validarCedula: dígito verificador. */
export const errorCedula = (v: Record<string, unknown>): string | null => ('cedula' in v && !cedulaEcuatorianaValida(String(v['cedula'] ?? '').trim()) ? 'La cédula no es válida.' : null);

const OPCIONALES_NULOS = new Set(['ruc', 'direccion', 'sector', 'fechaNacimiento']);

/** Quita vacíos y recorta textos (cuerpo() de la referencia); los datos adicionales vacíos van como null. */
export function cuerpoCliente(v: Record<string, unknown>): Record<string, string | null> {
  return Object.fromEntries(
    Object.entries(v)
      .map(([k, x]): [string, string | null] => [k, String(x ?? '').trim() || null])
      .filter(([k, x]) => x !== null || OPCIONALES_NULOS.has(k)),
  );
}
