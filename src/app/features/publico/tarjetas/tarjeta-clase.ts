import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';

/** Tarjeta de clase: horarios, lugar y entrenador. */
@Component({
  selector: 'app-tarjeta-clase',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card h-100" [attr.data-clase]="clase().id">
      <img [src]="clase()['imagen']" class="card-img-top img-fluid" [alt]="'Clase de ' + clase()['nombre'] + ' en Planeta Fitness'" loading="lazy" width="800" height="450" />
      <div class="card-body">
        <h3 class="h4">{{ clase()['nombre'] }}</h3>
        @if (clase()['descripcion']) {
          <p class="small">{{ clase()['descripcion'] }}</p>
        }
        <ul class="list-unstyled small">
          @for (h of horarios(); track $index) {
            <li><i class="bi bi-clock" aria-hidden="true"></i> <strong>{{ h['dia'] }}</strong> {{ h['horaInicio'] }}{{ h['horaFin'] ? ' – ' + h['horaFin'] : '' }}</li>
          }
        </ul>
        <dl class="small mb-0 row">
          <dt class="col-4">Lugar</dt><dd class="col-8">{{ clase()['lugar'] || 'Gimnasio' }}</dd>
          <dt class="col-4">Entrenador</dt><dd class="col-8 mb-0">{{ nombreEntrenador() }}</dd>
        </dl>
      </div>
    </article>
  `,
})
export class TarjetaClase {
  readonly clase = input.required<Registro>();
  readonly entrenador = input<Registro | null>(null);

  protected readonly horarios = computed(() => (this.clase()['horarios'] as Registro[]) ?? []);
  protected readonly nombreEntrenador = computed(() => {
    const e = this.entrenador();
    if (e) return String(e['nombre'] || `${e['nombres'] ?? ''} ${e['apellidos'] ?? ''}`.trim());
    return String((this.clase()['entrenador'] as Registro | undefined)?.['nombre'] ?? 'Por confirmar');
  });
}
