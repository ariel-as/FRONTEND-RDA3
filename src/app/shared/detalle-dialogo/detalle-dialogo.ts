import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { InsigniaEstado } from '../components/insignia-estado/insignia-estado';
import { DetalleDialogoService } from './detalle-dialogo.service';

/** Diálogo de solo lectura con el detalle de un registro, por secciones. «Cerrar», la X y Esc lo cierran. */
@Component({
  selector: 'app-detalle-dialogo',
  imports: [InsigniaEstado, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { border: 1px solid var(--color-borde); border-radius: .5rem; background: var(--color-superficie); color: var(--color-texto); width: 100%; max-width: min(56rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); padding: 0; overflow: hidden; }
    dialog[open] { display: flex; flex-direction: column; }
    dialog::backdrop { background: rgb(0 0 0 / 0.6); }
    .dd-cabecera { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .75rem 1rem .75rem 1.5rem; border-bottom: 1px solid var(--color-borde-suave); background: var(--color-superficie); }
    .dd-cabecera h2 { margin: 0; overflow-wrap: anywhere; }
    .dd-x { min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; }
    .dd-cuerpo { flex: 1 1 auto; overflow-y: auto; overflow-x: hidden; padding: 1.25rem 1.5rem; }
    .dd-pie { display: flex; justify-content: flex-end; padding: .75rem 1.5rem; border-top: 1px solid var(--color-borde-suave); background: var(--color-superficie); }
    .dd-seccion + .dd-seccion { margin-top: 1.5rem; }
    .dd-seccion h3 { font-size: .8rem; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--color-texto-suave); margin: 0 0 .6rem; }
    .dd-tarjeta { border: 1px solid var(--color-borde-suave); border-radius: .5rem; background: var(--color-superficie-2); padding: .75rem 1rem; }
    .dd-campos { display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: .75rem 1.5rem; margin: 0; }
    .dd-campos dt { font-size: .8rem; font-weight: 600; color: var(--color-texto-suave); }
    .dd-campos dd { margin: 0; overflow-wrap: anywhere; }
    .dd-num { font-variant-numeric: tabular-nums; }
    table { width: 100%; margin: 0; --bs-table-bg: transparent; --bs-table-color: var(--color-texto); }
    th, td { overflow-wrap: anywhere; vertical-align: middle; }
    th { font-size: .8rem; color: var(--color-texto-suave); }
    .dd-vacio { color: var(--color-texto-suave); font-style: italic; margin: 0; }
    @media (max-width: 767.98px) {
      .dd-cuerpo { padding: 1rem; }
      .dd-campos { grid-template-columns: 1fr; }
      table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      table, table tbody, table tr, table td { display: block; width: 100%; }
      table tr { border: 1px solid var(--color-borde-suave); border-radius: .5rem; padding: .5rem .75rem; margin-bottom: .75rem; background: var(--color-superficie-2); }
      table td { display: flex; justify-content: space-between; gap: 1rem; border: 0; padding: .25rem 0; text-align: right; }
      table td::before { content: attr(data-etiqueta); font-weight: 600; font-size: .8rem; color: var(--color-texto-suave); text-align: left; }
    }
  `,
  template: `
    <ng-template #valor let-v>
      @if (v.insignia) {
        <app-insignia-estado [vista]="v.insignia" />
      } @else {
        <span [class.dd-num]="v.monto">{{ v.texto }}</span>
      }
    </ng-template>

    @if (servicio.solicitud(); as s) {
      <dialog #dialogo role="dialog" aria-modal="true" aria-labelledby="dd-titulo" (cancel)="$event.preventDefault(); servicio.cerrar()">
        <header class="dd-cabecera">
          <h2 id="dd-titulo" class="h5">{{ s.titulo }}</h2>
          <button type="button" class="btn btn-link link-body-emphasis dd-x" aria-label="Cerrar el detalle" (click)="servicio.cerrar()">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </header>
        <div class="dd-cuerpo">
          @for (sec of s.secciones; track $index; let i = $index) {
            <section class="dd-seccion" [attr.aria-labelledby]="'dd-sec-' + i">
              <h3 [id]="'dd-sec-' + i">{{ sec.titulo }}</h3>
              @switch (sec.tipo) {
                @case ('campos') {
                  @if (sec.tipo === 'campos') {
                    <div [class.dd-tarjeta]="sec.tarjeta">
                      <dl class="dd-campos">
                        @for (c of sec.campos; track $index) {
                          <div>
                            <dt>{{ c.etiqueta }}</dt>
                            <dd><ng-container *ngTemplateOutlet="valor; context: { $implicit: c }" /></dd>
                          </div>
                        }
                      </dl>
                    </div>
                  }
                }
                @case ('tabla') {
                  @if (sec.tipo === 'tabla') {
                    @if (sec.filas.length) {
                      <table class="table table-sm">
                        <caption class="visually-hidden">{{ sec.titulo }}</caption>
                        <thead>
                          <tr>
                            @for (col of sec.columnas; track $index) {
                              <th scope="col" [class.text-end]="col.monto">{{ col.etiqueta }}</th>
                            }
                          </tr>
                        </thead>
                        <tbody>
                          @for (fila of sec.filas; track $index) {
                            <tr>
                              @for (celda of fila; track $index; let c = $index) {
                                <td [attr.data-etiqueta]="sec.columnas[c].etiqueta" [class.text-end]="sec.columnas[c].monto">
                                  <ng-container *ngTemplateOutlet="valor; context: { $implicit: celda }" />
                                </td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    } @else {
                      <p class="dd-vacio">Sin registros</p>
                    }
                  }
                }
                @case ('lista') {
                  @if (sec.tipo === 'lista') {
                    @if (sec.texto) {
                      <p class="mb-0">{{ sec.texto }}</p>
                    } @else {
                      <p class="dd-vacio">Sin registros</p>
                    }
                  }
                }
              }
            </section>
          } @empty {
            <p class="dd-vacio">Este registro no tiene datos para mostrar.</p>
          }
        </div>
        <footer class="dd-pie">
          <button type="button" class="btn btn-outline-secondary" (click)="servicio.cerrar()">Cerrar</button>
        </footer>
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
