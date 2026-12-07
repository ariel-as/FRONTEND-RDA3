export const ROLES: [string, string][] = [['ADM', 'Administrador'], ['REC', 'Recepcionista'], ['ENT', 'Entrenador'], ['CON', 'Contadora']];
export const NOMBRE_ROL: Record<string, string> = Object.fromEntries(ROLES);
export const PERMITE: Record<string, string> = {
  ADM: 'Todo el panel, incluidas anulaciones, usuarios y configuración.',
  REC: 'Recepción: entradas, inscripciones, clientes, ventas, pedidos, caja y mensajes.',
  ENT: 'Rutinas de sus clientes, clases, aforo y su asistencia.',
  CON: 'Contabilidad: facturas y SRI, cuadres y cierres, reportes y lectura de otras tablas.',
};
export const PATRON_CONTRASENA = '^(?=.*[A-Za-z])(?=.*\\d).{8,72}$';

export const rolesTexto = (roles: unknown): string => (Array.isArray(roles) ? roles.map((r) => NOMBRE_ROL[String(r)] ?? String(r)).join(', ') : '');

/** Debe quedar al menos un rol; el administrador no puede quitarse a sí mismo el rol ADM. */
export function errorRoles(roles: string[], esUnoMismo: boolean): string | null {
  if (!roles.length) return 'Marca al menos un rol.';
  if (esUnoMismo && !roles.includes('ADM')) return 'No puedes quitarte el rol de Administrador a ti mismo.';
  return null;
}

/** Valida el alta: roles, coincidencia de contraseñas y formato. */
export function errorNuevoUsuario(v: Record<string, unknown>): string | null {
  if (!Array.isArray(v['roles']) || !v['roles'].length) return 'Selecciona al menos un rol para la cuenta.';
  if (v['contrasena'] !== v['confirmacion']) return 'Las contraseñas no coinciden.';
  return null;
}

export const estadoSiguiente = (estado: unknown): 'A' | 'I' => (estado === 'A' ? 'I' : 'A');
