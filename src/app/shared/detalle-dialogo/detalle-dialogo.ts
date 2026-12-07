import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { InsigniaEstado } from '../components/insignia-estado/insignia-estado';
import { DetalleDialogoService } from './detalle-dialogo.service';

/** Diálogo de solo lectura con el detalle de un registro. Un solo botón «Cerrar»; Esc también cierra. */
@Component({
  selector: 'app-detalle-dialogo',
  imports: [InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { border: 1px solid var(--color-borde); border-radius: .5rem; background: var(--color-superficie); color: var(--color-texto); max-width: min(40rem, calc(100vw - 2rem)); width: 100%; padding: 1.5rem; max-height: calc(100dvh - 2rem); overflow-y: auto; }
    dialog::backdrop { background: rgb(0 0 0 / 0.6); }
  `,
  template: `
    @if (servicio.solicitud(); as s) {
      <dialog #dialogo role="dialog" aria-modal="true" aria-labelledby="dd-titulo" (cancel)="$event.preventDefault(); servicio.cerrar()">
        <h2 id="dd-titulo" class="h5">{{ s.titulo }}</h2>
        <dl class="row mb-3">
          @for (l of s.lineas; track $index) {
            <dt class="col-sm-5">{{ l.etiqueta }}</dt>
            <dd class="col-sm-7">
              @if (l.insignia) {
                <app-insignia-estado [vista]="l.insignia" />
              } @else {
                {{ l.valor }}
              }
            </dd>
          } @empty {
            <dd class="col-12">Este registro no tiene datos para mostrar.</dd>
          }
        </dl>
        <div class="d-flex justify-content-end">
          <button type="button" class="btn btn-outline-secondary" (click)="servicio.cerrar()">Cerrar</button>
        </div>
      </dialog>
    }
  `,
})
export class DetalleDialogo {
  protected readonly servicio = inject(DetalleDialogoService);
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
