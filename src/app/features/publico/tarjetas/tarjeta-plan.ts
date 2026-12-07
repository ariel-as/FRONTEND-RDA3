import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';
import { IMAGEN_GENERICA, etiquetaIva, formatearPrecio } from '../../../core/models/presentacion';

/** Tarjeta de plan: precio mensual, servicios incluidos y "Elegir plan". */
@Component({
  selector: 'app-tarjeta-plan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card h-100 position-relative" [class.pf-plan-recomendado]="recomendado()" [attr.data-plan]="plan().id">
      @if (recomendado()) {
        <span class="pf-cinta"><i class="bi bi-star-fill" aria-hidden="true"></i> Más elegido</span>
      }
      <img [src]="imagen()" (error)="fallo.set(true)" class="card-img-top img-fluid" [alt]="nombre() + ' de Planeta Fitness'" loading="lazy" width="600" height="450" />
      <div class="card-body d-flex flex-column gap-2">
        <h3 class="h4 mb-0">{{ nombre() }}</h3>
        @if (plan()['descripcion']) {
          <p class="small mb-0">{{ plan()['descripcion'] }}</p>
        }
        <p class="mb-0"><span class="pf-precio-grande">{{ precio() }}</span> <span class="small text-body-secondary">/ mes</span></p>
        <p class="small text-body-secondary mb-0">{{ iva() }}</p>
        @if (personas() > 1) {
          <p class="small mb-0"><strong>Plan para {{ personas() }} personas:</strong> lo contratas tú como titular; tus acompañantes se registran en recepción con su cédula.</p>
        }
        @if (beneficios().length) {
          <h4 class="h6 text-uppercase mb-0">Incluye</h4>
          <ul class="list-unstyled small flex-grow-1 mb-0">
            @for (b of beneficios(); track b) {
              <li class="d-flex gap-2 py-1"><i class="bi bi-check-circle-fill text-success" aria-hidden="true"></i><span>{{ b }}</span></li>
            }
          </ul>
        }
        <button type="button" class="btn w-100 mt-auto" [class.btn-primary]="recomendado()" [class.btn-outline-secondary]="!recomendado()" [attr.aria-label]="'Elegir plan: ' + nombre() + ', ' + precio() + ' al mes' + (recomendado() ? ', el más elegido' : '')" (click)="elegir.emit(plan())">Elegir plan</button>
      </div>
    </article>
  `,
})
export class TarjetaPlan {
  readonly plan = input.required<Registro>();
  readonly elegir = output<Registro>();
  /** Plan destacado como «Más elegido». */
  readonly recomendado = input(false);
  protected readonly fallo = signal(false);
  protected readonly imagen = computed(() => (this.fallo() ? IMAGEN_GENERICA : String(this.plan()['imagen'] ?? IMAGEN_GENERICA)));


  protected readonly nombre = computed(() => String(this.plan()['nombre'] ?? ''));
  protected readonly precio = computed(() => formatearPrecio(this.plan()['precio']));
  protected readonly iva = computed(() => etiquetaIva(this.plan()['porcentajeIva']));
  protected readonly personas = computed(() => Number(this.plan()['personas'] ?? 1));
  protected readonly beneficios = computed(() => (this.plan()['beneficios'] as string[]) ?? []);
}
