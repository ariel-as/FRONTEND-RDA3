import { FormGroup } from '@angular/forms';
import { DetalleError, esApiError } from '../core/models/api.models';

/**
 * mostrarErroresServidor de la referencia: un 400 con `detalles` deja el mensaje junto a cada campo.
 * `mapa` traduce el nombre del servidor al del control. Devuelve el primer control marcado.
 */
export function aplicarErroresServidor(form: FormGroup, error: unknown, mapa: Record<string, string> = {}): string | null {
  if (!esApiError(error) || !Array.isArray(error.detalles)) return null;
  let primero: string | null = null;
  (error.detalles as (DetalleError | string)[]).forEach((d) => {
    const dato = typeof d === 'string' ? ({ mensaje: d } as DetalleError) : d;
    const campo = String(dato.campo ?? dato.field ?? dato.path ?? dato.nombre ?? '');
    const nombre = mapa[campo] ?? campo;
    const control = form.get(nombre);
    if (!control) return;
    control.setErrors({ servidor: String(dato.mensaje ?? dato.message ?? 'Revisa este campo.') });
    control.markAsTouched();
    primero ??= nombre;
  });
  return primero;
}
