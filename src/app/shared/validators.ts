import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

// Validadores reutilizables sacados de validacion.controller.js. Un campo vacío es válido:
// la obligatoriedad se exige con Validators.required.

export const REGEX = {
  cedula: /^\d{10}$/,
  cedulaORuc: /^\d{10}(\d{3})?$/,
  telefono: /^09\d{8}$/,
  nombre: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s'-]{2,60}$/,
  contrasena: /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/,
  codigoPlan: /^PF-\d{4}$/,
  correo: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  fecha: /^\d{4}-\d{2}-\d{2}$/,
} as const;

const vacio = (c: AbstractControl): boolean => c.value === null || c.value === undefined || String(c.value).trim() === '';
const texto = (c: AbstractControl): string => String(c.value ?? '').trim();

/** Algoritmo del dígito verificador de la cédula ecuatoriana. */
export function cedulaEcuatorianaValida(valor: string): boolean {
  if (!REGEX.cedula.test(valor)) return false;
  const provincia = Number(valor.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
  if (Number(valor[2]) >= 6) return false;
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let producto = Number(valor[i]) * coef[i];
    if (producto >= 10) producto -= 9;
    suma += producto;
  }
  return (10 - (suma % 10)) % 10 === Number(valor[9]);
}

/** Cédula de 10 dígitos con verificador. */
export function validarCedula(): ValidatorFn {
  return (c): ValidationErrors | null => {
    if (vacio(c)) return null;
    const v = texto(c);
    if (!REGEX.cedula.test(v)) return { cedulaFormato: true };
    return cedulaEcuatorianaValida(v) ? null : { cedulaInvalida: true };
  };
}

/** Cédula (10) o RUC (13) por formato: `^\d{10}(\d{3})?$`. */
export function validarCedulaORuc(): ValidatorFn {
  return (c): ValidationErrors | null => (vacio(c) || REGEX.cedulaORuc.test(texto(c)) ? null : { cedulaORuc: true });
}

export function validarCorreo(): ValidatorFn {
  return (c): ValidationErrors | null => (vacio(c) || REGEX.correo.test(texto(c)) ? null : { correo: true });
}

export function validarTelefono(): ValidatorFn {
  return (c): ValidationErrors | null => (vacio(c) || REGEX.telefono.test(texto(c)) ? null : { telefono: true });
}

export function validarNombre(): ValidatorFn {
  return (c): ValidationErrors | null => (vacio(c) || REGEX.nombre.test(texto(c)) ? null : { nombre: true });
}

export function validarContrasena(): ValidatorFn {
  return (c): ValidationErrors | null => (vacio(c) || REGEX.contrasena.test(String(c.value)) ? null : { contrasena: true });
}

/** El campo debe coincidir con otro control hermano del mismo grupo (por ejemplo, repetir contraseña). */
export function validarCoincidencia(otro: string): ValidatorFn {
  return (c): ValidationErrors | null => {
    if (vacio(c)) return null;
    return c.parent?.get(otro)?.value === c.value ? null : { coincidencia: true };
  };
}

/** Monto con hasta 2 decimales. `min` es el mínimo permitido (por defecto 0,01). */
export function validarMonto(min = 0.01, max = Number.MAX_SAFE_INTEGER): ValidatorFn {
  return (c): ValidationErrors | null => {
    if (vacio(c)) return null;
    const n = Number(String(c.value).replace(',', '.'));
    if (!Number.isFinite(n) || !/^\d+([.,]\d{1,2})?$/.test(texto(c))) return { monto: true };
    if (n < min) return { montoMinimo: { min } };
    if (n > max) return { montoMaximo: { max } };
    return null;
  };
}

/** Entero mayor que cero (cantidades). */
export function validarEnteroPositivo(max = Number.MAX_SAFE_INTEGER): ValidatorFn {
  return (c): ValidationErrors | null => {
    if (vacio(c)) return null;
    if (!/^\d+$/.test(texto(c)) || Number(c.value) < 1) return { enteroPositivo: true };
    return Number(c.value) > max ? { enteroMaximo: { max } } : null;
  };
}

/** Fecha AAAA-MM-DD real. `max` y `min` también en AAAA-MM-DD. */
export function validarFecha(opciones: { min?: string; max?: string } = {}): ValidatorFn {
  return (c): ValidationErrors | null => {
    if (vacio(c)) return null;
    const v = texto(c);
    const fecha = new Date(`${v}T00:00:00`);
    const real = REGEX.fecha.test(v) && !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === v;
    if (!real) return { fecha: true };
    if (opciones.min && v < opciones.min) return { fechaMinima: { min: opciones.min } };
    if (opciones.max && v > opciones.max) return { fechaMaxima: { max: opciones.max } };
    return null;
  };
}

const dmy = (iso: string): string => iso.split('-').reverse().join('/');

/** Mensajes de usuario por cada error (H9: qué pasó y qué hacer). */
export function mensajeDeErrores(errores: ValidationErrors | null | undefined): string {
  if (!errores) return '';
  const e = errores;
  if (e['required']) return 'Este campo es obligatorio.';
  if (e['cedulaFormato']) return 'La cédula debe tener 10 dígitos, sin letras ni guiones.';
  if (e['cedulaInvalida']) return 'La cédula no es válida. Revisa los dígitos.';
  if (e['cedulaORuc']) return 'Escribe una cédula de 10 dígitos o un RUC de 13 dígitos.';
  if (e['correo'] || e['email']) return 'Escribe un correo válido, por ejemplo: nombre@correo.com';
  if (e['telefono']) return 'El teléfono debe tener 10 dígitos y empezar por 09. Ejemplo: 0991234567.';
  if (e['nombre']) return 'Escribe un nombre de entre 2 y 60 letras.';
  if (e['contrasena']) return 'La contraseña necesita entre 8 y 72 caracteres, con letras y números.';
  if (e['coincidencia']) return 'Los valores no coinciden. Vuelve a escribirlos igual.';
  if (e['monto']) return 'Escribe un monto válido con hasta 2 decimales.';
  if (e['montoMinimo']) return `El valor mínimo es ${(e['montoMinimo'] as { min: number }).min}.`;
  if (e['montoMaximo']) return `El valor máximo es ${(e['montoMaximo'] as { max: number }).max}.`;
  if (e['enteroPositivo']) return 'Escribe un número entero mayor que cero.';
  if (e['enteroMaximo']) return `El valor máximo es ${(e['enteroMaximo'] as { max: number }).max}.`;
  if (e['fecha']) return 'Revisa la fecha.';
  if (e['fechaMinima']) return `La fecha no puede ser anterior al ${dmy((e['fechaMinima'] as { min: string }).min)}.`;
  if (e['fechaMaxima']) return `La fecha no puede pasar del ${dmy((e['fechaMaxima'] as { max: string }).max)}.`;
  if (e['minlength']) return `Escribe al menos ${(e['minlength'] as { requiredLength: number }).requiredLength} caracteres para continuar.`;
  if (e['maxlength']) return `Escribe como máximo ${(e['maxlength'] as { requiredLength: number }).requiredLength} caracteres.`;
  if (e['min']) return `El valor mínimo es ${(e['min'] as { min: number }).min}.`;
  if (e['max']) return `El valor máximo es ${(e['max'] as { max: number }).max}.`;
  if (typeof e['patron'] === 'string') return e['patron'];
  if (e['pattern']) return 'El valor no tiene el formato esperado.';
  if (typeof e['servidor'] === 'string') return e['servidor'];
  return 'Revisa este campo antes de continuar.';
}
