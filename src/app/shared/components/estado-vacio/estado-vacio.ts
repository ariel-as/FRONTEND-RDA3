import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Estado vacío que explica qué hacer (H10). La acción se proyecta dentro. */
@Component({
  selector: 'app-estado-vacio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text-center px-3" [class]="punteado() ? 'pf-vacio py-4' : 'py-5'">
      <i class="bi text-body-secondary" [class]="'bi-' + icono() + (punteado() ? ' pf-vacio-icono' : ' display-5')" aria-hidden="true"></i>
      <h2 class="mt-3" [class]="punteado() ? 'h6 fw-bold' : 'h5'">{{ titulo() }}</h2>
      @if (mensaje()) {
        <p class="text-body-secondary mb-3">{{ mensaje() }}</p>
      }
      <ng-content />
    </div>
  `,
})
export class EstadoVacio {
  readonly titulo = input('No hay nada para mostrar');
  readonly mensaje = input('');
  readonly icono = input('inbox');
  /** Recuadro de borde punteado con ícono grande, para invitar a empezar un formulario. */
  readonly punteado = input(false);
}
