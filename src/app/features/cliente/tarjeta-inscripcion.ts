import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Registro } from '../../core/models/dominio.models';
import { fechaCorta, formatearPrecio } from '../../core/models/presentacion';
import { InsigniaEstado } from '../../shared/components/insignia-estado/insignia-estado';

/** Inscripción a un plan: fechas, ingresos que quedan, estado y valor. */
@Component({
  selector: 'app-tarjeta-inscripcion',
  imports: [InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card card-body h-100">
      <h3 class="h5">{{ plan() }}</h3>
      <p class="small mb-1">Inicio: {{ fecha(ins()['fechaInicio']) }} · Fin: {{ fecha(ins()['fechaFin']) }}</p>
      @if (restantes() !== null) {
        <p class="small mb-1">Ingresos que te quedan: <strong>{{ restantes() }}</strong></p>
      } @else if (ins()['ingresosTotal']) {
        <p class="small mb-1">Total de ingresos del plan: {{ ins()['ingresosTotal'] }}</p>
      }
      <p class="mb-1"><app-insignia-estado tipo="inscripcionCliente" [codigo]="$any(ins()['estado'])" /></p>
      <p class="fw-bold mb-0">Valor: {{ precio(ins()['totalCobrar'] ?? ins()['valor'] ?? 0) }}</p>
    </article>
  `,
})
export class TarjetaInscripcion {
  readonly ins = input.required<Registro>();
  protected readonly fecha = fechaCorta;
  protected readonly precio = formatearPrecio;
  protected readonly plan = computed(() => String(this.ins()['plan'] || (this.ins()['membresia'] as Registro | undefined)?.['nombre'] || this.ins()['membresiaId'] || 'Plan'));
  // mis-inscripciones trae fecha de fin y total de ingresos; los restantes solo los ve el personal.
  protected readonly restantes = computed(() => {
    const r = this.ins()['ingresosRestantes'] ?? this.ins()['ingresosDisponibles'];
    return r === undefined || r === null ? null : r;
  });
}
