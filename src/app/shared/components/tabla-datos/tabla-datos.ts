import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, TemplateRef, computed, contentChild, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { EstadoVista, esClaveEstado, estadoDeTexto } from '../../estados';
import { EstadoVacio } from '../estado-vacio/estado-vacio';
import { InsigniaEstado } from '../insignia-estado/insignia-estado';

export interface ColumnaTabla<T = Record<string, unknown>> {
  clave: string;
  titulo: string;
  ordenable?: boolean;
  /** Cómo obtener el valor a mostrar, ordenar y buscar. Por defecto `fila[clave]`. */
  valor?: (fila: T) => string | number | null | undefined;
  /** La celda se dibuja con la plantilla `#celda` proyectada. */
  plantilla?: boolean;
  /** Clase de alineación, por ejemplo `text-end` para montos. */
  clase?: string;
  /**
   * Insignia de estado de la celda. Por defecto, las columnas `estado`, `activo`, `situacion`… se pintan
   * como insignia a partir de su texto; `false` lo desactiva.
   */
  insignia?: ((fila: T) => EstadoVista | null) | false;
}

/** Fecha de una celda: `dd/mm/aaaa` y, si la trae, la hora aparte (se muestra en gris). */
export function fechaTabla(valor: unknown): { fecha: string; hora: string } | null {
  if (typeof valor !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(valor.trim());
  if (!m) return null;
  const [, a, mes, d, h, min, zona] = m;
  if (h === undefined || (h === '00' && min === '00')) return { fecha: `${d}/${mes}/${a}`, hora: '' };
  if (!zona) return { fecha: `${d}/${mes}/${a}`, hora: `${h}:${min}` };
  const f = new Date(valor.trim());
  if (Number.isNaN(f.getTime())) return null;
  const dos = (n: number) => String(n).padStart(2, '0');
  return { fecha: `${dos(f.getDate())}/${dos(f.getMonth() + 1)}/${f.getFullYear()}`, hora: `${dos(f.getHours())}:${dos(f.getMinutes())}` };
}

/** Texto largo de una celda: se corta con elipsis y el texto completo va en `title`. */
export const LARGO_ELIPSIS = 40;

export interface OrdenTabla {
  clave: string;
  direccion: 'asc' | 'desc';
}

export interface ContextoCelda<T> {
  $implicit: T;
  columna: ColumnaTabla<T>;
}

/**
 * Tabla de datos: columnas configurables, búsqueda con debounce de 300 ms, orden, paginación,
 * skeleton al cargar, estado vacío y tarjetas en móvil (< 768 px).
 * Con `servidor` activo no filtra ni pagina: emite los cambios para que la pantalla pida a la API.
 */
@Component({
  selector: 'app-tabla-datos',
  imports: [NgTemplateOutlet, EstadoVacio, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Tarjetas en móvil: un texto largo (un correo) se parte en vez de ensanchar la tarjeta más que la pantalla.
  styles: `
    .pf-tarjetas { grid-template-columns: minmax(0, 1fr); }
    .pf-tarjetas dt { flex-shrink: 0; }
    .pf-tarjetas dd { min-width: 0; overflow-wrap: anywhere; }
  `,
  template: `
    <ng-template #simple let-v>
      @if (fecha(v); as fh) {
        <span class="text-nowrap">{{ fh.fecha }}</span>
        @if (fh.hora) {
          <span class="text-body-secondary small ms-1">{{ fh.hora }}</span>
        }
      } @else if (esLargo(v)) {
        <span class="pf-elipsis" [attr.title]="v">{{ v }}</span>
      } @else {
        {{ v }}
      }
    </ng-template>

    @if (buscable()) {
      <div class="mb-3">
        <label class="visually-hidden" [attr.for]="idBusqueda">Buscar en la tabla</label>
        <div class="input-group">
          <span class="input-group-text"><i class="bi bi-search" aria-hidden="true"></i></span>
          <input [id]="idBusqueda" type="search" class="form-control" placeholder="Buscar…" autocomplete="off" [attr.aria-describedby]="avisoPagina() ? idBusqueda + '-ayuda' : null" [value]="texto()" (input)="buscar($any($event.target).value)" />
          @if (texto()) {
            <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
          }
        </div>
        @if (avisoPagina()) {
          <p class="form-text mb-0" [id]="idBusqueda + '-ayuda'"><i class="bi bi-info-circle" aria-hidden="true"></i> Buscando en esta página.</p>
        }
      </div>
    }

    <div aria-live="polite" class="visually-hidden">{{ cargando() ? 'Cargando datos…' : total() + ' resultados' }}</div>

    @if (!cargando() && total() === 0) {
      <app-estado-vacio [titulo]="vacioTitulo()" [mensaje]="vacioMensaje()" icono="inbox" />
    } @else {
      <!-- Tabla: tablet y escritorio -->
      <div class="table-responsive pf-tabla-contenedor d-none d-md-block">
        <table class="table align-middle pf-tabla mb-0">
          <caption class="visually-hidden">{{ titulo() }}</caption>
          <thead>
            <tr>
              @for (c of columnas(); track c.clave) {
                <th scope="col" [class]="c.clase ?? ''" [attr.aria-sort]="ariaSort(c)">
                  @if (c.ordenable) {
                    <button type="button" class="btn btn-link p-0 text-reset fw-bold text-decoration-none" (click)="ordenarPor(c)">
                      {{ c.titulo }}
                      <i class="bi" [class]="iconoOrden(c)" aria-hidden="true"></i>
                    </button>
                  } @else {
                    {{ c.titulo }}
                  }
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @if (cargando()) {
              @for (n of esqueleto; track n) {
                <tr>
                  @for (c of columnas(); track c.clave) {
                    <td><span class="pf-skeleton"></span></td>
                  }
                </tr>
              }
            } @else {
              @for (f of visibles(); track $index) {
                <tr [class]="claseFila()?.(f) ?? ''">
                  @for (c of columnas(); track c.clave) {
                    <td [class]="c.clase ?? ''">
                      @if (c.plantilla && celda(); as t) {
                        <ng-container [ngTemplateOutlet]="t" [ngTemplateOutletContext]="{ $implicit: f, columna: c }" />
                      } @else {
                        @if (insigniaDe(f, c); as e) {
                        <app-insignia-estado [vista]="e" />
                      } @else {
                        <ng-container [ngTemplateOutlet]="simple" [ngTemplateOutletContext]="{ $implicit: valorDe(f, c) }" />
                      }
                      }
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <!-- Tarjetas: móvil -->
      <div class="d-md-none d-grid gap-3 pf-tarjetas">
        @if (cargando()) {
          @for (n of esqueleto; track n) {
            <div class="pf-superficie p-3"><span class="pf-skeleton mb-2"></span><span class="pf-skeleton"></span></div>
          }
        } @else {
          @for (f of visibles(); track $index) {
            <article class="pf-superficie p-3" [class]="claseFila()?.(f) ?? ''">
              <dl class="mb-0">
                @for (c of columnas(); track c.clave) {
                  <div class="d-flex justify-content-between gap-3 py-1">
                    <dt class="fw-semibold">{{ c.titulo }}</dt>
                    <dd class="mb-0 text-end">
                      @if (c.plantilla && celda(); as t) {
                        <ng-container [ngTemplateOutlet]="t" [ngTemplateOutletContext]="{ $implicit: f, columna: c }" />
                      } @else {
                        @if (insigniaDe(f, c); as e) {
                        <app-insignia-estado [vista]="e" />
                      } @else {
                        <ng-container [ngTemplateOutlet]="simple" [ngTemplateOutletContext]="{ $implicit: valorDe(f, c) }" />
                      }
                      }
                    </dd>
                  </div>
                }
              </dl>
            </article>
          }
        }
      </div>

      @if (paginas() > 1) {
        <nav class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3" aria-label="Paginación">
          <span class="small">Página {{ pagina() }} de {{ paginas() }} · {{ total() }} registros</span>
          <div class="d-flex gap-2">
            <button type="button" class="btn btn-outline-secondary" [disabled]="pagina() <= 1" (click)="irA(pagina() - 1)">Anterior</button>
            <button type="button" class="btn btn-outline-secondary" [disabled]="pagina() >= paginas()" (click)="irA(pagina() + 1)">Siguiente</button>
          </div>
        </nav>
      }
    }
  `,
})
export class TablaDatos<T extends object = Record<string, unknown>> {
  private static contador = 0;
  protected readonly idBusqueda = `tabla-busqueda-${++TablaDatos.contador}`;
  protected readonly esqueleto = [1, 2, 3, 4, 5];

  readonly columnas = input.required<ColumnaTabla<T>[]>();
  readonly filas = input<T[]>([]);
  readonly titulo = input('Tabla de datos');
  readonly cargando = input(false);
  /** Clase extra de una fila (por ejemplo, resaltar las vencidas). */
  readonly claseFila = input<((fila: T) => string) | null>(null);
  readonly buscable = input(true);
  readonly tamPagina = input(10);
  readonly vacioTitulo = input('No hay resultados');
  readonly vacioMensaje = input('Prueba con otra búsqueda o quita los filtros.');
  /** Modo servidor: el filtrado, el orden y la paginación los hace la API. */
  readonly servidor = input(false);
  /** Total de registros en modo servidor. */
  readonly totalServidor = input(0);
  readonly paginaServidor = input(1);
  /** La API no busca: el buscador filtra solo la página visible y lo avisa. */
  readonly busquedaLocalEnServidor = input(false);
  protected readonly avisoPagina = computed(() => this.servidor() && this.busquedaLocalEnServidor() && this.paginas() > 1);

  readonly busquedaCambio = output<string>();
  readonly ordenCambio = output<OrdenTabla>();
  readonly paginaCambio = output<number>();

  protected readonly celda = contentChild<TemplateRef<ContextoCelda<T>>>('celda');

  protected readonly texto = signal('');
  private readonly orden = signal<OrdenTabla | null>(null);
  private readonly paginaLocal = signal(1);
  private readonly busqueda$ = new Subject<string>();

  protected readonly pagina = computed(() => (this.servidor() ? this.paginaServidor() : this.paginaLocal()));

  constructor() {
    this.busqueda$.pipe(debounceTime(300), takeUntilDestroyed(inject(DestroyRef))).subscribe((t) => {
      this.texto.set(t);
      this.paginaLocal.set(1);
      this.busquedaCambio.emit(t);
    });
  }

  protected fecha(v: unknown): { fecha: string; hora: string } | null {
    return fechaTabla(v);
  }
  protected esLargo(v: unknown): boolean {
    return typeof v === 'string' && v.length > LARGO_ELIPSIS;
  }

  /** Insignia de la celda: la de la columna o, en columnas de estado, la que sale de su texto. */
  protected insigniaDe(fila: T, c: ColumnaTabla<T>): EstadoVista | null {
    if (c.insignia === false) return null;
    if (c.insignia) return c.insignia(fila);
    return esClaveEstado(c.clave) ? estadoDeTexto(this.valorDe(fila, c), c.clave) : null;
  }

  protected valorDe(fila: T, c: ColumnaTabla<T>): string | number {
    const v = c.valor ? c.valor(fila) : (fila as Record<string, unknown>)[c.clave];
    return v === null || v === undefined ? '' : (v as string | number);
  }

  private readonly filtradas = computed(() => {
    if (this.servidor()) return this.filas();
    const q = this.texto().trim().toLowerCase();
    let lista = this.filas();
    if (q) lista = lista.filter((f) => this.columnas().some((c) => String(this.valorDe(f, c)).toLowerCase().includes(q)));
    const o = this.orden();
    const col = o ? this.columnas().find((c) => c.clave === o.clave) : null;
    if (o && col) {
      const signo = o.direccion === 'asc' ? 1 : -1;
      lista = [...lista].sort((a, b) => {
        const va = this.valorDe(a, col);
        const vb = this.valorDe(b, col);
        const comparacion = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'es', { numeric: true });
        return comparacion * signo;
      });
    }
    return lista;
  });

  protected readonly total = computed(() => (this.servidor() ? this.totalServidor() : this.filtradas().length));
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / Math.max(1, this.tamPagina()))));
  protected readonly visibles = computed(() => {
    if (this.servidor()) return this.filtradas();
    const inicio = (this.paginaLocal() - 1) * this.tamPagina();
    return this.filtradas().slice(inicio, inicio + this.tamPagina());
  });

  protected buscar(valor: string): void { this.busqueda$.next(valor); }
  protected limpiar(): void { this.texto.set(''); this.paginaLocal.set(1); this.busquedaCambio.emit(''); }

  protected ordenarPor(c: ColumnaTabla<T>): void {
    const actual = this.orden();
    const direccion = actual?.clave === c.clave && actual.direccion === 'asc' ? 'desc' : 'asc';
    const nuevo: OrdenTabla = { clave: c.clave, direccion };
    this.orden.set(nuevo);
    this.ordenCambio.emit(nuevo);
  }
  protected ariaSort(c: ColumnaTabla<T>): 'ascending' | 'descending' | null {
    const o = this.orden();
    if (!c.ordenable) return null;
    return o?.clave === c.clave ? (o.direccion === 'asc' ? 'ascending' : 'descending') : null;
  }
  protected iconoOrden(c: ColumnaTabla<T>): string {
    const o = this.orden();
    if (o?.clave !== c.clave) return 'bi-arrow-down-up';
    return o.direccion === 'asc' ? 'bi-sort-up' : 'bi-sort-down';
  }
  protected irA(p: number): void {
    const destino = Math.min(Math.max(1, p), this.paginas());
    this.paginaLocal.set(destino);
    this.paginaCambio.emit(destino);
  }
}
