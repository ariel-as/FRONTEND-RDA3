import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';
import { IMAGEN_GENERICA, etiquetaIva, formatearPrecio, urlImagenValida } from '../../../core/models/presentacion';
import { textoStockBajo } from '../tienda/categorias';

/** Tarjeta de producto: precio con IVA, disponibilidad por stock vendible e imagen con respaldo. */
@Component({
  selector: 'app-tarjeta-producto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card h-100" [attr.data-producto]="producto().id">
      <img [src]="origen()" (error)="fallo()" class="card-img-top img-fluid" [alt]="nombre()" loading="lazy" width="600" height="600" referrerpolicy="no-referrer" />
      <div class="card-body d-flex flex-column gap-2">
        <p class="d-flex flex-wrap gap-1 mb-0">
          @if (categoria()) {
            <span class="pf-etiqueta">{{ categoria() }}</span>
          }
          @if (!disponible()) {
            <span class="badge text-bg-secondary"><i class="bi bi-slash-circle" aria-hidden="true"></i> {{ motivo() }}</span>
          } @else if (stockBajo()) {
            <span class="pf-etiqueta pf-etiqueta-aviso"><i class="bi bi-exclamation-circle" aria-hidden="true"></i> {{ stockBajo() }}</span>
          }
        </p>
        <h3 class="h5 mb-0">{{ nombre() }}</h3>
        @if (descripcion()) {
          <p class="small flex-grow-1 mb-0">{{ descripcion() }}</p>
        }
        <p class="mb-0"><span class="fs-4 fw-bold pf-precio">{{ precio() }}</span><br /><span class="small text-body-secondary">{{ iva() }}</span></p>
        <button
          type="button"
          class="btn btn-primary w-100 mt-auto"
          [disabled]="!disponible()"
          [attr.aria-label]="disponible() ? 'Agregar al carrito: ' + nombre() + ', precio ' + precio() + ', quedan ' + stock() : motivo() + ': ' + nombre()"
          (click)="agregar.emit(producto())"
        >
          <i class="bi bi-cart-plus" aria-hidden="true"></i> {{ disponible() ? 'Agregar' : motivo() }}
        </button>
      </div>
    </article>
  `,
})
export class TarjetaProducto {
  readonly producto = input.required<Registro>();
  readonly agregar = output<Registro>();

  private readonly fallos = signal(0);
  protected readonly stock = computed(() => Number(this.producto()['stock'] ?? 0));
  protected readonly disponible = computed(() => this.producto()['disponible'] !== false && this.stock() > 0);
  // stock ya es el vendible: sin unidades es «Agotado», aunque el servidor mande disponible: false.
  protected readonly motivo = computed(() => (this.stock() <= 0 ? 'Agotado' : 'No disponible'));
  protected readonly stockBajo = computed(() => textoStockBajo(this.stock()));
  protected readonly nombre = computed(() => String(this.producto()['nombre'] ?? ''));

  protected readonly categoria = computed(() => String(this.producto()['categoria'] ?? this.producto()['categoriaId'] ?? ''));
  protected readonly descripcion = computed(() => String(this.producto()['descripcion'] ?? ''));
  protected readonly precio = computed(() => formatearPrecio(this.producto()['precio']));
  protected readonly iva = computed(() => etiquetaIva(this.producto()['porcentajeIva']));

  /** imagenUrl (solo https) → imagen fija → genérica. */
  protected readonly origen = computed(() => {
    const p = this.producto();
    const cadena = [urlImagenValida(p['imagenUrl']), p['imagen'] as string, IMAGEN_GENERICA].filter((x): x is string => Boolean(x));
    return cadena[Math.min(this.fallos(), cadena.length - 1)];
  });

  protected fallo(): void {
    this.fallos.update((n) => n + 1);
  }
}
