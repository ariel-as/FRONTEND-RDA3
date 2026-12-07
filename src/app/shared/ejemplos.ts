/**
 * Ejemplos reales para los `placeholder` de los campos (H6/H10): empiezan con «Ej.:» y no reemplazan a la etiqueta.
 * La clave es el `id` o el `formcontrolname` del campo; se ignoran prefijos como `fd-` o `ni-`.
 */
const EJEMPLOS: [RegExp, string][] = [
  [/ruc/, 'Ej.: 1790012345001'],
  [/cedula|identificacion|documento/, 'Ej.: 1712345678'],
  [/telefono|celular|movil|whatsapp/, 'Ej.: 0991234567'],
  [/correo|email/, 'Ej.: nombre@correo.com'],
  [/codigoproveedor|codproveedor/, 'Ej.: MON-473'],
  [/lote/, 'Ej.: L2408-B'],
  [/contenido/, 'Ej.: 2 lb'],
  [/talla/, 'Ej.: XL'],
  [/apellido/, 'Ej.: Pérez'],
  [/razonsocial|empresa|proveedor(nombre)?$/, 'Ej.: Distribuidora Andina S.A.'],
  [/nombre/, 'Ej.: María'],
  [/direccion/, 'Ej.: Av. Amazonas N34-120'],
  [/login|usuario/, 'Ej.: mperez'],
  [/marca/, 'Ej.: Optimum Nutrition'],
  [/precio|monto|costo|valor|total|abono|efectivo|recibido|saldo|importe|pago|comision/, 'Ej.: 12.50'],
  [/porcentaje|descuento/, 'Ej.: 10'],
  [/cupo|aforo|capacidad|personas/, 'Ej.: 20'],
  [/series/, 'Ej.: 4'],
  [/repeticiones|reps/, 'Ej.: 12'],
  [/dias|duracion|meses/, 'Ej.: 30'],
  [/peso/, 'Ej.: 72.5'],
  [/altura|estatura/, 'Ej.: 1.70'],
  [/cantidad|stock|unidades/, 'Ej.: 10'],
  [/motivo/, 'Ej.: Producto con la caja dañada'],
  [/observacion|nota|comentario/, 'Ej.: Llegó completo'],
  [/descripcion/, 'Ej.: Proteína de suero sabor vainilla'],
  [/asunto|titulo/, 'Ej.: Horario de feriado'],
  [/ejercicio/, 'Ej.: Sentadilla con barra'],
  [/especialidad/, 'Ej.: Funcional'],
];

const TIPOS_SIN_EJEMPLO = new Set(['date', 'datetime-local', 'time', 'month', 'week', 'checkbox', 'radio', 'file', 'hidden', 'search', 'password', 'color', 'range', 'submit', 'button', 'reset', 'url']);

/** Ejemplo para un campo según su clave y tipo, o `null` si no aplica. */
export function ejemploCampo(clave: string | null | undefined, tipo = 'text'): string | null {
  if (TIPOS_SIN_EJEMPLO.has(String(tipo).toLowerCase())) return null;
  const limpia = String(clave ?? '')
    .replace(/^[a-z]{1,3}-/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
  if (!limpia) return null;
  return EJEMPLOS.find(([r]) => r.test(limpia))?.[1] ?? null;
}

/** Pone el ejemplo a un control que todavía no tiene `placeholder`. */
export function ponerEjemplo(el: HTMLInputElement | HTMLTextAreaElement): void {
  if (el.hasAttribute('placeholder') || el.readOnly || el.disabled) return;
  const tipo = el instanceof HTMLInputElement ? el.type : 'text';
  const ejemplo = ejemploCampo(el.id || el.getAttribute('formcontrolname') || el.name, tipo);
  if (ejemplo) el.setAttribute('placeholder', ejemplo);
}
