import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Estado vacío que explica qué hacer (H10). La acción se proyecta dentro. */
@Component({
  selector: 'app-estado-vacio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text-center py-5 px-3">
      <i class="bi display-5 text-body-secondary" [class]="'bi-' + icono()" aria-hidden="true"></i>
      <h2 class="h5 mt-3">{{ titulo() }}</h2>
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
}
