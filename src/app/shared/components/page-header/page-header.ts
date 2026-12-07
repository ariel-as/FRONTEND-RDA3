import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface Miga {
  texto: string;
  ruta?: string;
}

/** Título de la pantalla, migas de pan y una única acción principal (proyectada con `accion`). */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pf-page-header d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
      <div>
        @if (migas().length) {
          <nav aria-label="Migas de pan">
            <ol class="breadcrumb mb-1">
              @for (m of migas(); track m.texto; let ultimo = $last) {
                <li class="breadcrumb-item" [class.active]="ultimo" [attr.aria-current]="ultimo ? 'page' : null">
                  @if (m.ruta && !ultimo) {
                    <a [routerLink]="m.ruta">{{ m.texto }}</a>
                  } @else {
                    {{ m.texto }}
                  }
                </li>
              }
            </ol>
          </nav>
        }
        <h1 class="h2 fw-bold mb-1">{{ titulo() }}</h1>
        <ng-content select="[descripcion]" />
      </div>
      <div class="d-flex flex-wrap gap-2">
        <ng-content select="[accion]" />
      </div>
    </header>
  `,
})
export class PageHeader {
  readonly titulo = input.required<string>();
  readonly migas = input<Miga[]>([]);
}
