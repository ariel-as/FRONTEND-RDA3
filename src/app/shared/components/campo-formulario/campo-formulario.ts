import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { mensajeDeErrores } from '../../validators';
import { AyudaInfo } from '../ayuda-info/ayuda-info';

/**
 * Etiqueta + control + ayuda + error. Conecta `aria-invalid`, `aria-describedby` y `aria-required`
 * con el control proyectado. El control debe llevar el mismo `id` que `idCampo`.
 */
@Component({
  selector: 'app-campo-formulario',
  imports: [AyudaInfo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-3">
      <div class="d-flex align-items-center gap-1">
        <label [attr.for]="idCampo()" class="form-label mb-1">
          {{ etiqueta() }}
          @if (obligatorio()) {
            <span aria-hidden="true">*</span>
            <span class="visually-hidden">(obligatorio)</span>
          }
        </label>
        @if (info()) {
          <app-ayuda-info class="mb-1" [texto]="info()" [etiqueta]="etiqueta()" />
        }
      </div>
      <ng-content />
      @if (ayuda()) {
        <div class="form-text" [id]="idCampo() + '-ayuda'">{{ ayuda() }}</div>
      }
      @if (mensajeError(); as m) {
        <div class="d-block mt-1 small text-danger fw-semibold" [id]="idCampo() + '-error'">
          <i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}
        </div>
      }
    </div>
  `,
})
export class CampoFormulario {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly etiqueta = input.required<string>();
  readonly idCampo = input.required<string>();
  readonly ayuda = input('');
  /** Texto del ícono de ayuda (ⓘ) junto a la etiqueta, para los campos que no son obvios. */
  readonly info = input('');
  readonly obligatorio = input(false);
  readonly control = input<AbstractControl | null>(null);
  /** Error que viene del servidor (se muestra junto al campo). */
  readonly errorServidor = input('');

  private readonly cambios = signal(0);

  protected readonly mensajeError = computed(() => {
    this.cambios();
    if (this.errorServidor()) return this.errorServidor();
    const c = this.control();
    return c && c.invalid && (c.touched || c.dirty) ? mensajeDeErrores(c.errors) : '';
  });

  constructor() {
    effect((onCleanup) => {
      const c = this.control();
      if (!c) return;
      const sub = c.events.subscribe(() => this.cambios.update((n) => n + 1));
      onCleanup(() => sub.unsubscribe());
    });

    effect(() => {
      const id = this.idCampo();
      const error = this.mensajeError();
      const el = this.host.nativeElement.querySelector<HTMLElement>('input, select, textarea');
      if (!el) return;
      if (!el.id) el.id = id;
      if (error) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
      if (this.obligatorio()) el.setAttribute('aria-required', 'true');
      const ids = [this.ayuda() ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
      if (ids) el.setAttribute('aria-describedby', ids);
      else el.removeAttribute('aria-describedby');
    });
  }
}
