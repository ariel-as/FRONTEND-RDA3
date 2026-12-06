import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TemaService } from '../../../core/services/tema.service';

/** Botón para cambiar entre tema claro y oscuro (guarda la preferencia). */
@Component({
  selector: 'app-selector-tema',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center"
      style="min-width: 44px"
      [attr.aria-pressed]="temas.tema() === 'oscuro'"
      [attr.aria-label]="temas.tema() === 'oscuro' ? 'Cambiar al tema claro' : 'Cambiar al tema oscuro'"
      [attr.title]="temas.tema() === 'oscuro' ? 'Tema claro' : 'Tema oscuro'"
      (click)="temas.alternar()"
    >
      <i class="bi" [class]="temas.tema() === 'oscuro' ? 'bi-sun-fill' : 'bi-moon-stars-fill'" aria-hidden="true"></i>
    </button>
  `,
})
export class SelectorTema {
  protected readonly temas = inject(TemaService);
}
