import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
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
  /** Devuelve el mensaje de éxito (si no devuelve nada, no se anuncia ni se recarga). */
  ejecutar: () => Promise<string | void | null> | string | void | null;
}

/** `enlazarBoton` y los botones por fila: solo se ven los permitidos; los peligrosos piden confirmación. */
@Component({
  selector: 'app-acciones-fila',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="d-flex flex-wrap gap-1">
      @for (a of visibles(); track a.texto) {
        <button type="button" class="btn btn-sm" [class]="a.peligro ? 'btn-outline-danger' : 'btn-outline-primary'" [disabled]="a.deshabilitada || ocupado" [attr.aria-label]="nombre(a)" (click)="ejecutar(a)">
          {{ a.texto }}
        </button>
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

  protected ocupado = false;
  protected readonly visibles = computed(() => this.acciones().filter((a) => this.permisos.puede(a.permiso)));

  protected nombre(a: AccionFila): string | null {
    if (!a.etiqueta) return null;
    return a.etiqueta.includes(a.texto) ? a.etiqueta : `${a.texto}: ${a.etiqueta}`;
  }

  async ejecutar(a: AccionFila): Promise<void> {
    if (this.ocupado) return;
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
