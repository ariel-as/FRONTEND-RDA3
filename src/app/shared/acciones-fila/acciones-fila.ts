import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { mensajeDe } from '../../core/models/api.models';
import { MensajesService } from '../../core/services/mensajes.service';
import { Permiso, PermisosService } from '../../core/services/permisos.service';
import { DialogoService, OpcionesConfirmacion } from '../components/dialogo-confirmacion/dialogo.service';

/** Una acción de fila (`acciones` de crearLista en lista-api.controller.js). */
export interface AccionFila {
  texto: string;
  /** Sin permiso el botón no se muestra. */
  permiso?: Permiso;
  /** Acción peligrosa: botón rojo con contorno y confirmación. */
  peligro?: boolean;
  /** Texto para lectores de pantalla, por ejemplo «Anular la venta 12». */
  etiqueta?: string;
  /** Si se indica, se pide confirmación antes de ejecutar. */
  confirmar?: OpcionesConfirmacion;
  deshabilitada?: boolean;
  /** Marca la acción principal de la fila (si no, se elige la primera que no sea de consulta ni peligrosa). */
  principal?: boolean;
  /** Devuelve el mensaje de éxito (si no devuelve nada, no se anuncia ni se recarga). */
  ejecutar: () => Promise<string | void | null> | string | void | null;
}

const CONSULTA = /^(detalle|ver\b|ver |editar|historial|kárdex|kardex)/i;

const ICONOS: [RegExp, string][] = [
  [/^(detalle|ver)/i, 'bi-eye'],
  [/^editar/i, 'bi-pencil'],
  [/^(desactivar|dar de baja|suspender|bloquear)/i, 'bi-slash-circle'],
  [/^(anular|rechazar|cancelar)/i, 'bi-x-circle'],
  [/^(eliminar|borrar|quitar)/i, 'bi-trash'],
  [/^(activar|reactivar|aprobar|autorizar|confirmar)/i, 'bi-check2-circle'],
  [/^recibir/i, 'bi-box-arrow-in-down'],
  [/^devolver/i, 'bi-arrow-return-left'],
  [/^(cobrar|pagar)/i, 'bi-cash-coin'],
  [/(factura|nota|imprimir)/i, 'bi-receipt'],
  [/^(proveedor|catálogo)/i, 'bi-truck'],
  [/^(enviar|responder|notificar)/i, 'bi-send'],
  [/^(asignar|rutina)/i, 'bi-clipboard-plus'],
  [/^(entregar|despachar)/i, 'bi-bag-check'],
];

/** Ícono de una acción según su verbo (mismo verbo, mismo ícono en todas las pantallas). */
export function iconoAccion(texto: string): string {
  return ICONOS.find(([r]) => r.test(texto.trim()))?.[1] ?? 'bi-chevron-right';
}

/**
 * Reparte las acciones visibles: una principal como botón y el resto en el menú «⋯».
 * La principal es la marcada, o la primera que no sea de consulta ni peligrosa (o la primera no peligrosa).
 * Las peligrosas van al final del menú; si solo hay una acción, va como botón.
 */
export function repartirAcciones<A extends Pick<AccionFila, 'texto' | 'peligro' | 'principal'>>(acciones: A[]): { principal: A | null; menu: A[] } {
  if (acciones.length === 1) return { principal: acciones[0], menu: [] };
  const seguras = acciones.filter((a) => !a.peligro);
  const principal = seguras.find((a) => a.principal) ?? seguras.find((a) => !CONSULTA.test(a.texto)) ?? seguras[0] ?? null;
  const resto = acciones.filter((a) => a !== principal);
  return { principal, menu: [...resto.filter((a) => !a.peligro), ...resto.filter((a) => a.peligro)] };
}

/**
 * `enlazarBoton` y los botones por fila: solo se ven los permitidos; los peligrosos piden confirmación.
 * Columna compacta: la acción principal como botón y las demás en un menú «⋯» con íconos (peligrosas al final, en rojo).
 */
@Component({
  selector: 'app-acciones-fila',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: inline-block; }
    .btn-sm { min-height: 36px; }
    .mas { min-width: 36px; }
    .menu-fila { position: fixed; z-index: 1070; min-width: 13rem; display: block; }
    .dropdown-item { display: flex; align-items: center; gap: .5rem; min-height: 40px; }
    .dropdown-item.peligro { color: var(--color-error); }
    .dropdown-item.peligro:hover, .dropdown-item.peligro:focus { background: var(--color-error); color: var(--color-fondo); }
    .dropdown-item:disabled { opacity: .55; }
  `,
  template: `
    <div class="d-flex flex-nowrap align-items-center gap-1">
      @if (reparto().principal; as a) {
        <button type="button" class="btn btn-sm text-nowrap" [class]="a.peligro ? 'btn-outline-danger' : 'btn-outline-primary'" [disabled]="a.deshabilitada || ocupado" [attr.aria-label]="nombre(a)" [attr.title]="a.deshabilitada ? 'No disponible para este registro' : null" (click)="ejecutar(a)">
          <i class="bi" [class]="icono(a)" aria-hidden="true"></i> {{ a.texto }}
        </button>
      }
      @if (reparto().menu.length) {
        <button #boton type="button" class="btn btn-sm btn-outline-secondary mas" aria-haspopup="true" [attr.aria-expanded]="abierto()" [attr.aria-controls]="idMenu" [attr.aria-label]="etiquetaMas()" title="Más acciones" (click)="alternar()">
          <i class="bi bi-three-dots" aria-hidden="true"></i>
        </button>
        @if (abierto()) {
          <ul #menu class="dropdown-menu menu-fila shadow" [id]="idMenu" [style.top.px]="pos().top" [style.left.px]="pos().left">
            @for (a of reparto().menu; track a.texto) {
              @if (a.peligro && $index > 0 && !reparto().menu[$index - 1].peligro) {
                <li><hr class="dropdown-divider" /></li>
              }
              <li>
                <button type="button" class="dropdown-item" [class.peligro]="a.peligro" [disabled]="a.deshabilitada || ocupado" [attr.aria-label]="nombre(a)" (click)="ejecutar(a)">
                  <i class="bi" [class]="icono(a)" aria-hidden="true"></i> {{ a.texto }}
                  @if (a.deshabilitada) {
                    <span class="visually-hidden">(no disponible)</span>
                  }
                </button>
              </li>
            }
          </ul>
        }
      }
    </div>
  `,
})
export class AccionesFila {
  private readonly permisos = inject(PermisosService);
  private readonly dialogo = inject(DialogoService);
  private readonly mensajes = inject(MensajesService);

  readonly acciones = input.required<AccionFila[]>();
  /** Se emite tras una acción con éxito para que la pantalla recargue. */
  readonly hecho = output<void>();

  private static contador = 0;
  protected readonly idMenu = `menu-fila-${++AccionesFila.contador}`;
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly boton = viewChild<ElementRef<HTMLButtonElement>>('boton');
  private readonly menu = viewChild<ElementRef<HTMLUListElement>>('menu');

  protected ocupado = false;
  protected readonly abierto = signal(false);
  protected readonly pos = signal({ top: 0, left: 0 });
  protected readonly visibles = computed(() => this.acciones().filter((a) => this.permisos.puede(a.permiso)));
  protected readonly reparto = computed(() => repartirAcciones(this.visibles()));
  protected readonly etiquetaMas = computed(() => {
    const ref = this.reparto().menu.find((a) => a.etiqueta) ?? this.reparto().principal;
    const contexto = ref?.etiqueta ? this.nombre(ref) : null;
    return contexto ? `Más acciones (${contexto})` : 'Más acciones';
  });

  protected icono(a: AccionFila): string {
    return iconoAccion(a.texto);
  }

  protected alternar(): void {
    if (this.abierto()) {
      this.cerrar(true);
      return;
    }
    const r = this.boton()?.nativeElement.getBoundingClientRect();
    if (r) {
      const ancho = 224;
      const alto = this.reparto().menu.length * 44 + 24;
      const top = r.bottom + alto + 8 > window.innerHeight ? Math.max(8, r.top - alto - 4) : r.bottom + 4;
      this.pos.set({ top, left: Math.max(8, Math.min(r.right - ancho, window.innerWidth - ancho - 8)) });
    }
    this.abierto.set(true);
    setTimeout(() => this.menu()?.nativeElement.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus());
  }

  private cerrar(devolverFoco: boolean): void {
    if (!this.abierto()) return;
    this.abierto.set(false);
    if (devolverFoco) this.boton()?.nativeElement.focus();
  }

  @HostListener('keydown', ['$event'])
  protected teclaMenu(e: KeyboardEvent): void {
    if (!this.abierto() || !this.menu()?.nativeElement.contains(e.target as Node)) return;
    const botones = [...(this.menu()?.nativeElement.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = botones.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      botones[(i + paso + botones.length) % botones.length]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.cerrar(true);
    } else if (e.key === 'Tab') {
      this.cerrar(false);
    }
  }

  @HostListener('document:click', ['$event'])
  protected clicFuera(e: MouseEvent): void {
    if (!this.elemento.nativeElement.contains(e.target as Node)) this.cerrar(false);
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  protected alMoverVentana(): void {
    this.cerrar(false);
  }

  protected nombre(a: AccionFila): string | null {
    if (!a.etiqueta) return null;
    return a.etiqueta.includes(a.texto) ? a.etiqueta : `${a.texto}: ${a.etiqueta}`;
  }

  async ejecutar(a: AccionFila): Promise<void> {
    if (this.ocupado) return;
    this.cerrar(false);
    if (a.confirmar && !(await this.dialogo.confirmar({ peligro: a.peligro, ...a.confirmar }))) return;
    this.ocupado = true;
    try {
      const mensaje = await a.ejecutar();
      if (mensaje) {
        this.mensajes.exito(mensaje);
        this.hecho.emit();
      }
    } catch (error) {
      this.mensajes.error(mensajeDe(error, 'No se pudo completar la acción.'));
    } finally {
      this.ocupado = false;
    }
  }
}
