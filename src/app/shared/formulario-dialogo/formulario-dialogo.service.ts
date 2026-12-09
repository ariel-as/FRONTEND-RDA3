import { Injectable, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { mensajeDe } from '../../core/models/api.models';
import { PagoCobro } from '../../core/models/dominio.models';
import type { Pagos } from '../pagos/pagos';
import { aplicarErroresServidor } from '../errores-servidor';

export type TipoCampo = 'text' | 'textarea' | 'number' | 'select' | 'date' | 'time' | 'datetime-local' | 'email' | 'tel' | 'password' | 'checkbox' | 'checkboxes' | 'url' | 'interruptor';

export interface OpcionCampo {
  valor: string;
  texto: string;
}

/** Misma forma de `campos` de `formulario()` en lista-api.controller.js. */
export interface CampoDialogo {
  nombre: string;
  etiqueta: string;
  tipo?: TipoCampo;
  requerido?: boolean;
  opciones?: OpcionCampo[];
  /** Opciones que dependen de los valores actuales (por ejemplo, promociones del plan elegido). */
  opcionesDe?: (valores: Valores) => OpcionCampo[];
  min?: number;
  max?: number;
  maxlength?: number;
  /** Expresión regular (texto) que debe cumplir el valor. */
  patron?: string;
  mensajePatron?: string;
  ayuda?: string;
  /** Texto del ícono de ayuda (ⓘ) junto a la etiqueta. */
  info?: string;
  valor?: string | number | boolean | string[] | null;
  paso?: string;
  inputmode?: string;
  /** Ejemplo propio; sin él se usa el de `ejemplos.ts`. */
  placeholder?: string;
  /** Última fecha permitida (`AAAA-MM-DD`) en campos `date`. */
  maxFecha?: string;
  soloLectura?: boolean;
  /** Select con buscador (combobox) para listas largas de referencias. */
  buscable?: boolean;
  /** El campo solo se muestra (y se envía) cuando devuelve true. */
  visibleSi?: (valores: Valores) => boolean;
  /** Texto antes o después del control (input-group): `$` en montos, `%` en IVA, `días`, `u`. */
  prefijo?: string;
  sufijo?: string;
  /** Sección (fieldset con título e ícono) en la que va el campo. */
  seccion?: string;
  iconoSeccion?: string;
  /** Interruptor S/N: valores que guarda encendido y apagado (por defecto `S` y `N`). */
  valorSi?: string;
  valorNo?: string;
}

const MONEDA = /^(precio|costo|monto|total|subtotal|valor|descuento|saldo|efectivo|importe|abono|pago)/i;

/**
 * Pulido común de todos los diálogos: un select de solo Sí/No pasa a interruptor y los números
 * llevan prefijo o sufijo según su nombre ($ en montos, % en IVA, días, u en cantidades).
 */
export function pulirCampo(c: CampoDialogo): CampoDialogo {
  const x: CampoDialogo = { ...c };
  const valores = (x.opciones ?? []).map((o) => o.valor).sort().join(',');
  if (x.tipo === 'select' && valores === 'N,S') {
    x.tipo = 'interruptor';
    x.valorSi = 'S';
    x.valorNo = 'N';
    if (x.valor !== 'S' && x.valor !== 'N') x.valor = 'N';
  }
  if (x.tipo === 'number' && x.prefijo === undefined && x.sufijo === undefined) {
    const n = x.nombre;
    if (/porcentaje|iva/i.test(n)) x.sufijo = '%';
    else if (/dias|días/i.test(n)) x.sufijo = 'días';
    else if (/^(cantidad|stock|unidades)/i.test(n)) x.sufijo = 'u';
    else if (MONEDA.test(n)) x.prefijo = '$';
  }
  return x;
}

export type Valores = Record<string, string | number | boolean | string[] | undefined>;

/** Bloque de forma de pago dentro del diálogo (componente de pagos). */
export interface ConfigPagos {
  /** Total a cobrar; puede depender de lo que se elige en el formulario (por ejemplo el plan). */
  total: number | ((valores: Valores) => number);
  /** Cédula del cliente para ofrecer sus notas de crédito. */
  cliente?: string | ((valores: Valores) => string);
  /** El bloque solo aparece cuando esta función devuelve true (por defecto siempre). */
  visibleSi?: (valores: Valores) => boolean;
  /** Texto de apoyo sobre el total, por ejemplo «Total estimado según el plan». */
  nota?: (valores: Valores) => string;
}

export interface OpcionesFormulario<R = unknown> {
  titulo: string;
  mensaje?: string;
  campos: CampoDialogo[];
  textoConfirmar?: string;
  /** Acción peligrosa: el botón va en rojo con contorno (H4). */
  peligro?: boolean;
  /** Validación extra con todos los valores; devuelve el texto del error o null. */
  validarExtra?: (valores: Valores) => string | null;
  /** Se llama al abrir y en cada cambio de valores (para recargar listas dependientes). */
  alCambiar?: (valores: Valores, form: FormGroup) => void;
  alConfirmar?: (valores: Valores, pagos: PagoCobro[]) => Promise<R>;
  /** Forma de pago dentro del diálogo; los pagos llegan como segundo argumento de `alConfirmar`. */
  pagos?: ConfigPagos;
  /** Mensaje de éxito (o función que lo arma con el resultado). */
  exito?: string | ((resultado: R, valores: Valores) => string);
}

export interface ResultadoDialogo<R = unknown> {
  valores: Valores;
  resultado: R | null;
}

export interface SolicitudFormulario extends OpcionesFormulario<unknown> {
  form: FormGroup;
  resolver: (r: ResultadoDialogo<unknown> | null) => void;
}

function validadorPatron(patron: string, mensaje?: string): ValidatorFn {
  const regex = new RegExp(patron);
  return (c: AbstractControl): ValidationErrors | null => {
    const v = String(c.value ?? '');
    return !v || regex.test(v) ? null : { patron: mensaje || 'El valor no tiene el formato esperado.' };
  };
}

/** Arma un Reactive Form con las reglas de cada campo (requerido, min, max, maxlength, patrón). */
export function construirGrupo(campos: CampoDialogo[]): FormGroup {
  const controles: Record<string, FormControl> = {};
  for (const c of campos) {
    const tipo = c.tipo ?? 'text';
    const validadores: ValidatorFn[] = [];
    if (c.requerido) validadores.push(tipo === 'checkbox' ? Validators.requiredTrue : tipo === 'checkboxes' ? (x) => (Array.isArray(x.value) && x.value.length ? null : { required: true }) : Validators.required);
    if (tipo === 'number') {
      if (c.min !== undefined) validadores.push(Validators.min(c.min));
      if (c.max !== undefined) validadores.push(Validators.max(c.max));
    }
    const maxFecha = c.maxFecha;
    if (maxFecha) validadores.push((x) => (String(x.value ?? '') > maxFecha ? { patron: 'La fecha no puede ser futura.' } : null));
    if (c.maxlength) validadores.push(Validators.maxLength(c.maxlength));
    if (c.patron) validadores.push(validadorPatron(c.patron, c.mensajePatron));
    const inicial = c.valor ?? (tipo === 'checkbox' ? false : tipo === 'checkboxes' ? [] : tipo === 'interruptor' ? (c.valorNo ?? 'N') : '');
    const control = new FormControl(inicial, { nonNullable: true, validators: validadores });
    if (c.soloLectura) control.disable();
    controles[c.nombre] = control;
  }
  return new FormGroup(controles);
}

/** Valores listos para enviar: números como número (vacío = no se envía), casillas como booleano. */
export function valoresDe(campos: CampoDialogo[], form: FormGroup): Valores {
  const valores: Valores = {};
  for (const c of campos) {
    // Un campo oculto por `visibleSi` queda deshabilitado y no se envía.
    if (c.visibleSi && form.get(c.nombre)?.disabled) continue;
    const bruto = form.get(c.nombre)?.value;
    if (c.tipo === 'number') valores[c.nombre] = bruto === '' || bruto === null || bruto === undefined ? undefined : Number(bruto);
    else if (c.tipo === 'checkbox') valores[c.nombre] = Boolean(bruto);
    else if (typeof bruto === 'string') valores[c.nombre] = bruto.trim();
    else valores[c.nombre] = bruto;
  }
  return valores;
}

/**
 * `formulario({ titulo, mensaje, campos, alConfirmar, exito })` de lista-api.controller.js.
 * Abre un diálogo con un Reactive Form; el componente `FormularioDialogo` lo dibuja.
 * Al enviar valida, muestra el estado de carga y, si el servidor falla, deja el mensaje junto al campo.
 */
@Injectable({ providedIn: 'root' })
export class FormularioDialogoService {
  readonly solicitud = signal<SolicitudFormulario | null>(null);
  readonly ocupado = signal(false);
  readonly errorGeneral = signal('');
  /** Se incrementa en cada envío para que el resumen de errores enfoque el primer campo. */
  readonly intentos = signal(0);
  /** El componente de pagos del diálogo abierto (lo registra `FormularioDialogo`). */
  readonly pagosRef = signal<Pagos | null>(null);

  abrir<R = unknown>(opciones: OpcionesFormulario<R>): Promise<ResultadoDialogo<R> | null> {
    // Un diálogo nuevo cancela el que estuviera abierto.
    this.solicitud()?.resolver(null);
    this.ocupado.set(false);
    this.errorGeneral.set('');
    this.intentos.set(0);
    const campos = opciones.campos.map(pulirCampo);
    return new Promise((resolve) => {
      this.solicitud.set({
        ...(opciones as OpcionesFormulario<unknown>),
        campos,
        form: construirGrupo(campos),
        resolver: resolve as SolicitudFormulario['resolver'],
      });
    });
  }

  /** Abre, espera y devuelve el mensaje de éxito (o null si se canceló). */
  async formulario<R = unknown>(opciones: OpcionesFormulario<R>): Promise<string | null> {
    const r = await this.abrir(opciones);
    if (!r) return null;
    const exito = opciones.exito;
    return typeof exito === 'function' ? exito(r.resultado as R, r.valores) : (exito ?? 'Listo.');
  }

  async enviar(): Promise<boolean> {
    const s = this.solicitud();
    if (!s || this.ocupado()) return false;
    this.errorGeneral.set('');
    this.intentos.update((n) => n + 1);
    s.form.markAllAsTouched();
    if (s.form.invalid) return false;
    const valores = valoresDe(s.campos, s.form);
    const extra = s.validarExtra?.(valores) ?? null;
    if (extra) {
      this.errorGeneral.set(extra);
      return false;
    }
    if (!s.alConfirmar) {
      this.cerrarCon({ valores, resultado: null });
      return true;
    }
    const pagosVisibles = Boolean(s.pagos) && (s.pagos?.visibleSi?.(valores) ?? true);
    const comp = pagosVisibles ? this.pagosRef() : null;
    if (comp) {
      const errorPagos = comp.validar();
      if (errorPagos) {
        this.errorGeneral.set(`Revisa la forma de pago: ${errorPagos}`);
        return false;
      }
    }
    this.ocupado.set(true);
    try {
      const resultado = await s.alConfirmar(valores, comp?.obtener() ?? []);
      this.ocupado.set(false);
      this.cerrarCon({ valores, resultado });
      return true;
    } catch (error) {
      this.ocupado.set(false);
      aplicarErroresServidor(s.form, error);
      const mensaje = mensajeDe(error, 'No se pudo completar la acción.');
      // «El pago debe ser exactamente el total: X»: se toma el total del servidor y se explica.
      this.errorGeneral.set(comp?.ajustarDesdeError(mensaje) ?? mensaje);
      return false;
    }
  }

  cancelar(): void {
    if (this.ocupado()) return;
    this.cerrarCon(null);
  }

  private cerrarCon(r: ResultadoDialogo<unknown> | null): void {
    const s = this.solicitud();
    this.solicitud.set(null);
    s?.resolver(r);
  }
}
