import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';

/** Tarjeta de clase: horarios, lugar y entrenador. */
@Component({
  selector: 'app-tarjeta-clase',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card h-100" [attr.data-clase]="clase().id">
      <img [src]="clase()['imagen']" class="card-img-top pf-clase-imagen" [alt]="'Clase de ' + clase()['nombre'] + ' en Planeta Fitness'" loading="lazy" width="800" height="450" />
      <div class="card-body gap-3">
        <h3 class="pf-clase-nombre mb-0">{{ clase()['nombre'] }}</h3>
        @if (clase()['descripcion']) {
          <p class="mb-0 text-body-secondary">{{ clase()['descripcion'] }}</p>
        }
        @if (horarios().length) {
          <ul class="pf-clase-horarios" [attr.aria-label]="'Horarios de ' + clase()['nombre']">
            @for (h of horarios(); track $index) {
              <li class="pf-clase-horario">
                <span class="pf-clase-dia"><i class="bi bi-calendar3 me-2" aria-hidden="true"></i>{{ h['dia'] }}</span>
                <span class="pf-clase-hora">{{ h['horaInicio'] }}{{ h['horaFin'] ? ' – ' + h['horaFin'] : '' }}</span>
              </li>
            }
          </ul>
        }
        <dl class="pf-clase-meta">
          <div><dt>Lugar</dt><dd>{{ clase()['lugar'] || 'Gimnasio' }}</dd></div>
          <div><dt>Entrenador</dt><dd>{{ nombreEntrenador() }}</dd></div>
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
