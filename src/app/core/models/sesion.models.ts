export type RolSesion = 'user' | 'admin' | 'staff' | string;
export type RolEsperado = 'cliente' | 'user' | 'admin' | 'staff';

export interface RolUsuario {
  codigo?: string;
  id?: string;
  nombre?: string;
}

export interface Usuario {
  id?: string | number;
  cedula?: string;
  login?: string;
  nombre?: string;
  apellido?: string;
  correo?: string;
  telefono?: string;
  rol?: RolSesion;
  roles?: (string | RolUsuario)[];
  permisos?: string[];
  [clave: string]: unknown;
}

export interface RespuestaAuth {
  token?: string;
  usuario?: Usuario;
  permisos?: string[];
  [clave: string]: unknown;
}

export interface ResultadoSesion {
  ok: boolean;
  mensaje: string;
  usuario?: Usuario;
  error?: unknown;
}

export interface DatosRegistro {
  cedula: string;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string;
  nivelId?: string;
  nivel?: string;
  contrasena: string;
}

export interface Pendencia {
  clave: string;
  datos: unknown;
  momento: number;
}
