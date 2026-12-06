import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';

interface ErrorResumen {
  nombre: string;
  etiqueta: string;
  id: string;
}

/**
 * Resumen de errores arriba del formulario: un enlace por campo con error y foco en el primero.
 * El formulario incrementa `intentos` en cada envío fallido; los controles llevan id `campo-<nombre>`
 * (o el que indique `ids`).
 */
@Component({
  selector: 'app-resumen-errores-formulario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (intentos() > 0 && errores().length) {
      <div class="alert alert-danger" role="alert">
        <p class="fw-semibold mb-1">
          <i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i>
          {{ errores().length === 1 ? 'Revisa 1 campo:' : 'Revisa ' + errores().length + ' campos:' }}
        </p>
        <ul class="mb-0">
          @for (e of errores(); track e.nombre) {
            <li>
              <a [attr.href]="'#' + e.id" (click)="ir($event, e.id)">{{ e.etiqueta }}</a>
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class ResumenErroresFormulario {
  private readonly doc = inject(DOCUMENT);
  readonly form = input.required<FormGroup>();
  /** Etiqueta legible de cada control (si falta se usa el nombre). */
  readonly etiquetas = input<Record<string, string>>({});
  readonly ids = input<Record<string, string>>({});
  readonly intentos = input(0);

  private readonly cambios = signal(0);

  protected readonly errores = computed<ErrorResumen[]>(() => {
    this.cambios();
    const f = this.form();
    return Object.keys(f.controls)
      .filter((k) => f.controls[k].invalid)
      .map((nombre) => ({ nombre, etiqueta: this.etiquetas()[nombre] ?? nombre, id: this.ids()[nombre] ?? `campo-${nombre}` }));
  });

  constructor() {
    effect((onCleanup) => {
      const sub = this.form().events.subscribe(() => this.cambios.update((n) => n + 1));
      onCleanup(() => sub.unsubscribe());
    });
    // Al enviar con errores, el foco va al primer campo inválido.
    effect(() => {
      if (this.intentos() > 0) {
        const primero = this.errores()[0];
        if (primero) queueMicrotask(() => this.enfocar(primero.id));
      }
    });
  }

  protected ir(evento: Event, id: string): void {
    evento.preventDefault();
    this.enfocar(id);
  }

  private enfocar(id: string): void {
    const el = this.doc.getElementById(id);
    el?.scrollIntoView?.({ block: 'center' });
    el?.focus({ preventScroll: true });
  }
}
