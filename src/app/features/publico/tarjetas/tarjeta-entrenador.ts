import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';

/** Tarjeta de entrenador: foto (o iniciales si no hay), especialidad y descripción. */
@Component({
  selector: 'app-tarjeta-entrenador',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `.iniciales { aspect-ratio: 4 / 5; background: var(--color-superficie-2); font-size: 3rem; font-weight: 700; }`,
  template: `
    <article class="card h-100" [attr.data-entrenador]="entrenador().id">
      @if (entrenador()['imagen']) {
        <img [src]="entrenador()['imagen']" class="card-img-top img-fluid" [alt]="nombre() + ' de Planeta Fitness'" loading="lazy" width="560" height="700" />
      } @else {
        <div class="iniciales d-flex align-items-center justify-content-center" role="img" [attr.aria-label]="nombre() + ', sin foto'"><span aria-hidden="true">{{ iniciales() }}</span></div>
      }
      <div class="card-body">
        <h3 class="h5 fw-bold text-uppercase">{{ nombre() }}</h3>
        <p class="mb-2"><span class="badge text-bg-secondary">{{ entrenador()['especialidad'] || 'Entrenador' }}</span></p>
        <p class="small mb-0">{{ entrenador()['descripcion'] }}</p>
      </div>
    </article>
  `,
})
export class TarjetaEntrenador {
  readonly entrenador = input.required<Registro>();
  protected readonly nombre = computed(() => {
    const e = this.entrenador();
    return String(e['nombre'] || `${e['nombres'] ?? ''} ${e['apellidos'] ?? ''}`.trim());
  });
  protected readonly iniciales = computed(() => this.nombre().split(/\s+/).map((p) => p[0] ?? '').join('').slice(0, 2).toUpperCase());
}
