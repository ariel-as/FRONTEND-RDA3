import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { DialogoService } from './dialogo.service';

/**
 * Diálogo modal de confirmación. Usa el elemento nativo `<dialog>` con `showModal()`:
 * el navegador atrapa el foco, cierra con Esc y atenúa el fondo. El foco vuelve al botón que lo abrió.
 * Se coloca una sola vez en cada layout.
 */
@Component({
  selector: 'app-dialogo-confirmacion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { border: 1px solid var(--color-borde); border-radius: .5rem; background: var(--color-superficie); color: var(--color-texto); max-width: min(32rem, calc(100vw - 2rem)); width: 100%; padding: 1.5rem; }
    dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  `,
  template: `
    @if (servicio.solicitud(); as s) {
      <dialog
        #dialogo
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialogo-titulo"
        [attr.aria-describedby]="s.mensaje ? 'dialogo-mensaje' : null"
        (cancel)="$event.preventDefault(); servicio.responder(false)"
      >
        <h2 id="dialogo-titulo" class="h5">{{ s.titulo }}</h2>
        @if (s.mensaje) {
          <p id="dialogo-mensaje">{{ s.mensaje }}</p>
        }
        @if (s.resumen?.length) {
          <ul class="mb-3">
            @for (linea of s.resumen; track $index) {
              <li>{{ linea }}</li>
            }
          </ul>
        }
        <div class="d-flex flex-wrap justify-content-end gap-2">
          <button type="button" class="btn btn-outline-secondary" (click)="servicio.responder(false)">{{ s.textoCancelar || 'Cancelar' }}</button>
          <button type="button" class="btn" [class]="s.peligro ? 'btn-outline-danger' : 'btn-primary'" (click)="servicio.responder(true)">
            {{ s.textoConfirmar || 'Confirmar' }}
          </button>
        </div>
      </dialog>
    }
  `,
})
export class DialogoConfirmacion {
  protected readonly servicio = inject(DialogoService);
  private readonly doc = inject(DOCUMENT);
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');
  private previo: Element | null = null;

  constructor() {
    effect((onCleanup) => {
      const el = this.dialogo()?.nativeElement;
      if (!el) return;
      this.previo = this.doc.activeElement;
      if (typeof el.showModal === 'function') el.showModal();
      else el.setAttribute('open', '');
      onCleanup(() => {
        if (this.previo instanceof HTMLElement) this.previo.focus();
        this.previo = null;
      });
    });
  }
}
