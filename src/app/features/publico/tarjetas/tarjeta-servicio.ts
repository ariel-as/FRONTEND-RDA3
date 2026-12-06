import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';

/** Tarjeta de servicio del gimnasio (pesas, cardio, boxeo…). */
@Component({
  selector: 'app-tarjeta-servicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card h-100">
      <img [src]="servicio()['imagen']" class="card-img-top img-fluid" [alt]="servicio()['nombre'] + ' en Planeta Fitness'" loading="lazy" width="600" height="450" />
      <div class="card-body">
        <h3 class="h5">{{ servicio()['nombre'] }}</h3>
        <p class="small mb-0">{{ servicio()['descripcion'] }}</p>
      </div>
    </article>
  `,
})
export class TarjetaServicio {
  readonly servicio = input.required<Registro>();
}
