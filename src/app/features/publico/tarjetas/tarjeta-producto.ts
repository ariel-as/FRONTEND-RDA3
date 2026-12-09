import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Registro } from '../../../core/models/dominio.models';
import { IMAGEN_GENERICA, etiquetaIva, formatearPrecio, urlImagenValida } from '../../../core/models/presentacion';
import { textoStockBajo } from '../tienda/categorias';

/** Tarjeta de producto: precio con IVA, disponibilidad por stock vendible e imagen con respaldo. */
@Component({
  selector: 'app-tarjeta-producto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pf-producto { overflow: hidden; }
    /* Imagen encuadrada sin recortar, sobre fondo claro y con altura fija (todas las tarjetas iguales). */
    .marco { position: relative; height: 220px; overflow: hidden; background: var(--pf-fondo-imagen-producto); }
    .marco img { width: 100%; height: 100%; object-fit: contain; padding: .75rem; transition: transform .35s ease; }
    .pf-producto:hover .marco img { transform: scale(1.04); }
    .esquina { position: absolute; top: .6rem; left: .6rem; right: .6rem; display: flex; flex-wrap: wrap; justify-content: space-between; gap: .35rem; }
    .esquina .aviso { background: var(--color-superficie); }
    .pf-etiqueta-categoria { background: var(--pf-amarillo); color: var(--color-texto-sobre-accion); }
    .descripcion { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--color-texto-suave); }
    .pf-precio { font-size: 1.85rem; line-height: 1; }
    @media (prefers-reduced-motion: reduce) { .marco img { transition: none; } .pf-producto:hover .marco img { transform: none; } }
  `,
  template: `
    <article class="card h-100 pf-producto" [attr.data-producto]="producto().id">
      <div class="marco">
        <img [src]="origen()" (error)="fallo()" [alt]="nombre()" loading="lazy" width="600" height="600" referrerpolicy="no-referrer" />
        <p class="esquina mb-0">
          @if (categoria()) {
            <span class="pf-etiqueta pf-etiqueta-categoria">{{ categoria() }}</span>
          }
          @if (!disponible()) {
            <span class="badge text-bg-secondary"><i class="bi bi-slash-circle" aria-hidden="true"></i> {{ motivo() }}</span>
          } @else if (stockBajo()) {
            <span class="pf-etiqueta pf-etiqueta-aviso aviso"><i class="bi bi-exclamation-circle" aria-hidden="true"></i> {{ stockBajo() }}</span>
          }
        </p>
      </div>
      <div class="card-body d-flex flex-column gap-2">
        <h3 class="h5 fw-bold mb-0">{{ nombre() }}</h3>
        @if (descripcion()) {
          <p class="small mb-0 descripcion" [attr.title]="descripcion()">{{ descripcion() }}</p>
        }
        @if (tallas().length) {
          <p class="d-flex flex-wrap gap-1 mb-0" aria-label="Tallas disponibles">
            @for (t of tallas(); track t) {
              <span class="pf-chip-mini">{{ t }}</span>
            }
          </p>
        }
        <p class="mb-0 mt-auto d-flex align-items-baseline flex-wrap gap-2"><span class="pf-precio">{{ precio() }}</span><span class="small text-body-secondary">{{ iva() }}</span></p>
        <button
          type="button"
          class="btn btn-primary w-100"
          [disabled]="!disponible()"
          [attr.aria-label]="disponible() ? 'Agregar al carrito: ' + nombre() + ', precio ' + precio() + ', quedan ' + stock() : motivo() + ': ' + nombre()"
          (click)="agregar.emit(producto())"
        >
          <i class="bi bi-cart-plus" aria-hidden="true"></i> {{ disponible() ? 'Agregar al carrito' : motivo() }}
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
  /** Tallas del producto (lista o texto separado por comas), solo si el producto las trae. */
  protected readonly tallas = computed(() => {
    const t = this.producto()['tallas'] ?? this.producto()['talla'];
    const lista = Array.isArray(t) ? t : typeof t === 'string' ? t.split(',') : [];
    return lista.map((x) => String(x).trim()).filter(Boolean);
  });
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
