import { lista } from '../core/models/api.models';
import { OpcionCombo } from './components/combobox-busqueda/combobox-busqueda';

export const CONSUMIDOR_FINAL = '9999999999';

/** Clientes del servidor → opciones del combobox (valor: cédula; el texto es el nombre). */
export function opcionesDeClientes(respuesta: unknown): OpcionCombo[] {
  return lista<Record<string, unknown>>(respuesta as never).map((c) => {
    const cedula = String(c['cedula'] ?? c['id']);
    return { valor: cedula, texto: `${c['nombre'] ?? ''} ${c['apellido'] ?? ''}`.trim() || cedula, detalle: cedula };
  });
}
