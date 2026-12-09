import { DatePipe, CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { Registro } from '../../../core/models/dominio.models';
import { IMAGEN_GENERICA, imagenProducto, rutaImagen, urlImagenValida } from '../../../core/models/presentacion';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { ModoProducto, estadoStock, situacionCaducidad } from './producto-form';
import { OpcionSelect, ProductoFormulario } from './producto-formulario';
import { ProveedoresProducto, opcionesDe } from './proveedores-producto';

type Fila = Record<string, unknown>;

/** Orden de la referencia: por próxima caducidad y luego por nombre, o solo por nombre. */
export function ordenarProductos(filas: Fila[], orden: 'caducidad' | 'nombre'): Fila[] {
  const nombre = (p: Fila): string => String(p['nombre'] ?? '');
  const fecha = (p: Fila): string => String(p['proximaCaducidad'] || '9999').slice(0, 10);
  return [...filas].sort((a, b) => (orden === 'caducidad' ? fecha(a).localeCompare(fecha(b)) || nombre(a).localeCompare(nombre(b), 'es') : nombre(a).localeCompare(nombre(b), 'es')));
}

/** Filtros por caducidad de la referencia (`porCaducar`: 0 a 30 días; `caducados`: negativos). */
export function filtrarPorCaducidad(filas: Fila[], filtro: string): Fila[] {
  const dias = (p: Fila): number => (p['diasParaCaducar'] === null || p['diasParaCaducar'] === undefined || p['diasParaCaducar'] === '' ? NaN : Number(p['diasParaCaducar']));
  if (filtro === 'porCaducar') return filas.filter((p) => dias(p) >= 0 && dias(p) <= 30);
  if (filtro === 'caducados') return filas.filter((p) => dias(p) < 0);
  return filas;
}

/** `/admin/productos`: el CRUD de la defensa (listar, crear, editar, desactivar y proveedores). */
@Component({
  selector: 'app-productos',
  imports: [DatePipe, CurrencyPipe, PageHeader, TablaDatos, AccionesFila, InsigniaEstado, Mensaje, BotonAccion, ProductoFormulario, ProveedoresProducto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Productos" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Productos' }]">
      @if (puedeGestionar() && modo() === null) {
        <app-boton-accion accion icono="plus-lg" (pulsado)="nuevo()">Nuevo producto</app-boton-accion>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />

    @if (modo(); as m) {
      <div id="zona-formulario-producto" #zonaFormulario>
        @if (editando(); as e) {
          <div class="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2" role="status">
            <span>Editando: <strong>{{ e['nombre'] }}</strong> ({{ e['id'] }})</span>
            <button type="button" class="btn btn-sm btn-outline-secondary" (click)="cancelarEdicion()">Cancelar edición</button>
          </div>
        }
        <app-producto-formulario [modo]="m" [producto]="editando()" [categorias]="categorias()" [unidades]="unidades()" [errorCategorias]="errorCategorias()" [proveedorId]="proveedorNuevo" (guardado)="alGuardar($event)" (cancelado)="cerrarFormulario()" />
      </div>
    }

    <section class="card card-body mb-4" aria-labelledby="titulo-listado">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 id="titulo-listado" class="h5 mb-0">Listado</h2>
        <div class="d-flex flex-wrap gap-2">
          <label class="visually-hidden" for="filtro-estado">Filtrar por estado o caducidad</label>
          <select id="filtro-estado" class="form-select w-auto" [value]="filtro()" (change)="cambiarFiltro($any($event.target).value)">
            <option value="">Todos</option>
            <option value="porCaducar">Por caducar</option>
            <option value="caducados">Caducados</option>
            <option value="A">A la venta</option>
            <option value="I">Inactivo</option>
          </select>
          <label class="visually-hidden" for="filtro-orden">Ordenar productos</label>
          <select id="filtro-orden" class="form-select w-auto" [value]="orden()" (change)="cambiarOrden($any($event.target).value)">
            <option value="caducidad">Orden: caducidad</option>
            <option value="nombre">Orden: nombre</option>
          </select>
          @if (filtro() !== '' || texto() !== '') {
            <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
          }
        </div>
      </div>
      <app-tabla-datos
        [columnas]="columnas"
        [filas]="visibles()"
        titulo="Productos"
        [cargando]="cargando()"
        [servidor]="true"
        [busquedaLocalEnServidor]="true"
        [totalServidor]="total()"
        [paginaServidor]="pagina()"
        [tamPagina]="limite"
        vacioTitulo="No hay productos"
        vacioMensaje="Prueba con otro filtro o crea el primer producto."
        (busquedaCambio)="texto.set($event)"
        (paginaCambio)="irAPagina($event)"
      >
        <ng-template #celda let-p let-c="columna">
          @switch (c.clave) {
            <!-- Imagen + nombre + código -->
            @case ('producto') {
              <div class="d-flex align-items-center gap-2">
                <img [src]="imagen(p)" alt="" width="40" height="40" loading="lazy" class="rounded" style="object-fit: cover" />
                <div>
                  <span class="fw-semibold">{{ p.nombre }}</span>
                  <div class="small text-body-secondary">{{ p.id }}</div>
                  @if (p.revisarPrecio === true) {
                    <span class="badge text-bg-warning"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> Revisar precio de venta</span>
                  }
                </div>
              </div>
            }
            @case ('categoria') {
              {{ categoria(p) }}
            }
            @case ('precio') {
              <span>{{ p.precio | currency: 'USD' }}</span>
              <div class="small text-body-secondary">Con IVA {{ (p.precioConIva ?? p.precio) | currency: 'USD' }}</div>
            }
            @case ('stock') {
              @let s = stock(p);
              @switch (s.nivel) {
                @case ('caducadas') {
                  <span>Stock {{ s.stock }} (vendible {{ s.vendible }})</span>
                  <div class="small text-danger"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> Hay unidades caducadas pendientes de baja</div>
                }
                @case ('sin') { <span class="badge text-bg-secondary">Sin stock</span> }
                @case ('minimo') { <span class="badge text-bg-warning">{{ s.stock }} · Stock mínimo</span> }
                @default { <span>{{ s.stock }}</span> }
              }
            }
            @case ('caducidad') {
              @if (p.proximaCaducidad) {
                {{ p.proximaCaducidad | date: 'dd/MM/yyyy' }}
                <span class="small d-block">{{ situacion(p) }}</span>
                @if (alerta(p); as a) {
                  <span class="badge" [class]="a === 'Caducado' ? 'text-bg-danger' : 'text-bg-warning'">{{ a }}</span>
                }
              } @else {
                No caduca
              }
              <span class="small d-block text-body-secondary">{{ p.controlaCaducidad === 'S' || p.proximaCaducidad ? 'FEFO' : 'FIFO' }}</span>
            }
            @case ('estado') {
              <app-insignia-estado tipo="producto" [codigo]="p.estado" />
              <div class="small text-body-secondary">En web: {{ p.publicarWeb === 'S' || p.publicarWeb === true ? 'Sí' : 'No' }}</div>
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(p)" (hecho)="recargar()" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>

    <app-proveedores-producto [productos]="opcionesProductos()" />
  `,
})
export class Productos implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly permisos = inject(PermisosService);
  private readonly mensajes = inject(MensajesService);
  private readonly proveedores = viewChild(ProveedoresProducto);
  private readonly injector = inject(Injector);
  private readonly zonaFormulario = viewChild<ElementRef<HTMLElement>>('zonaFormulario');
  /** Botón «Editar» de la fila que abrió la edición, para devolverle el foco. */
  private origenEdicion: HTMLElement | null = null;

  protected readonly limite = 20;
  /** `?nuevoDeProveedor=ID`: el formulario nace en modo proveedor. */
  protected readonly proveedorNuevo = this.ruta.snapshot.queryParamMap.get('nuevoDeProveedor') ?? '';

  protected readonly modo = signal<ModoProducto | null>(null);
  protected readonly editando = signal<Registro | null>(null);
  protected readonly categorias = signal<OpcionSelect[]>([]);
  protected readonly errorCategorias = signal('');
  protected readonly unidades = signal<OpcionSelect[]>([{ valor: 'UND', texto: 'Unidad' }]);
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly filtro = signal('');
  protected readonly orden = signal<'caducidad' | 'nombre'>('caducidad');
  protected readonly texto = signal('');

  protected readonly puedeGestionar = () => this.permisos.puede('inventario:gestionar');

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'producto', titulo: 'Producto', plantilla: true, valor: (p) => `${p['nombre'] ?? ''} ${p['id'] ?? ''}` },
    { clave: 'categoria', titulo: 'Categoría', plantilla: true, valor: (p) => this.categoria(p) },
    { clave: 'precio', titulo: 'Precio', plantilla: true, clase: 'text-end' },
    { clave: 'stock', titulo: 'Stock', plantilla: true },
    { clave: 'caducidad', titulo: 'Caducidad', plantilla: true },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  /** Lo visible: orden y filtros de caducidad de la referencia, más la búsqueda sobre la página cargada. */
  protected readonly visibles = computed(() => {
    const q = this.texto().trim().toLowerCase();
    const base = ordenarProductos(filtrarPorCaducidad(this.filas(), this.filtro()), this.orden());
    return q ? base.filter((p) => `${p['nombre']} ${p['id']} ${this.categoria(p)}`.toLowerCase().includes(q)) : base;
  });
  protected readonly opcionesProductos = computed(() => this.filas().map((p) => ({ valor: String(p['id']), texto: `${p['nombre']} (${p['id']})` })));

  ngOnInit(): void {
    void this.cargarCatalogos();
    void this.listar();
    if (this.proveedorNuevo) this.modo.set('proveedor');
  }

  private async cargarCatalogos(): Promise<void> {
    try {
      const cats = lista<Registro>((await firstValueFrom(this.admin.categorias())) as never);
      this.categorias.set(cats.map((c) => ({ valor: String(c['id']), texto: String(c['descripcion'] ?? c['nombre'] ?? c['id']) })));
    } catch (e) {
      this.errorCategorias.set(`No se pudieron cargar las categorías: ${mensajeDe(e, 'intenta de nuevo más tarde')}.`);
    }
    try {
      const ops = opcionesDe(await firstValueFrom(this.admin.tablaOpciones('unidad_medida')));
      if (ops.length) this.unidades.set(ops.some((o) => o.valor === 'UND') ? ops : [{ valor: 'UND', texto: 'Unidad' }, ...ops]);
    } catch {
      // Se conserva la unidad por defecto: «Unidad».
    }
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const f = this.filtro();
      // Parámetros reales de la API: page, limit, orden=caducidad y estado (A o I).
      const res = (await firstValueFrom(
        this.admin.productos({ page: this.pagina(), limit: this.limite, orden: this.orden() === 'caducidad' ? 'caducidad' : undefined, estado: f && !['porCaducar', 'caducados'].includes(f) ? f : undefined }),
      )) as Pagina<Fila> | Fila[] | null;
      this.filas.set(lista<Fila>(res as never));
      const pg = !Array.isArray(res) ? res?.pagination : undefined;
      this.total.set(pg?.total ?? this.filas().length);
      if (pg?.page) this.pagina.set(pg.page);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los productos.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected recargar(): void {
    void this.listar();
  }
  protected cambiarFiltro(v: string): void {
    this.filtro.set(v);
    this.pagina.set(1);
    void this.listar();
  }
  protected cambiarOrden(v: string): void {
    this.orden.set(v === 'nombre' ? 'nombre' : 'caducidad');
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.texto.set('');
    if (this.filtro()) this.cambiarFiltro('');
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected nuevo(): void {
    this.exito.set('');
    this.editando.set(null);
    this.origenEdicion = null;
    this.modo.set('crear');
    this.irAlFormulario();
  }
  protected cerrarFormulario(): void {
    this.editando.set(null);
    this.origenEdicion = null;
    this.modo.set(this.proveedorNuevo ? 'proveedor' : null);
    this.irALaTabla();
  }
  /** «Cancelar edición»: vuelve al modo crear y devuelve el foco a la fila editada. */
  protected cancelarEdicion(): void {
    const fila = this.editando();
    const origen = this.origenEdicion;
    this.editando.set(null);
    this.origenEdicion = null;
    this.modo.set('crear');
    this.irALaTabla(() => this.botonEditarDe(fila, origen)?.focus({ preventScroll: true }));
  }
  protected alGuardar(mensaje: string): void {
    this.exito.set(mensaje);
    if (this.modo() === 'editar') this.cerrarFormulario();
    else this.irALaTabla();
    void this.listar();
  }

  private comportamiento(): ScrollBehavior {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  /** Tras renderizar el formulario: lo desplaza a la vista y enfoca su primer campo. */
  private irAlFormulario(): void {
    afterNextRender(
      () => {
        const zona = this.zonaFormulario()?.nativeElement;
        if (!zona) return;
        zona.scrollIntoView?.({ behavior: this.comportamiento(), block: 'start' });
        zona.querySelector<HTMLElement>('form input:not([disabled]), form select:not([disabled]), form textarea:not([disabled])')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  private irALaTabla(despues?: () => void): void {
    afterNextRender(
      () => {
        document.getElementById('titulo-listado')?.scrollIntoView?.({ behavior: this.comportamiento(), block: 'start' });
        despues?.();
      },
      { injector: this.injector },
    );
  }

  private botonEditarDe(fila: Registro | null, origen: HTMLElement | null): HTMLElement | null {
    if (origen?.isConnected) return origen;
    if (!fila) return null;
    const etiqueta = `Editar: producto ${String(fila['nombre'] ?? fila['id'])} (${String(fila['id'])})`;
    // «Editar» puede estar dentro del menú «⋯» (ya cerrado): entonces el foco vuelve a ese botón de la fila.
    const candidatos = [...document.querySelectorAll<HTMLElement>('app-acciones-fila button')].filter((b) => [etiqueta, `Más acciones (${etiqueta})`].includes(b.getAttribute('aria-label') ?? ''));
    return candidatos.find((b) => (b as { checkVisibility?: () => boolean }).checkVisibility?.()) ?? candidatos[0] ?? null;
  }

  /** Editar precarga los valores reales de `GET /admin/productos/:id`, no los del listado. */
  protected async editar(p: Fila): Promise<void> {
    const id = String(p['id']);
    const activo = document.activeElement;
    const origen = activo instanceof HTMLElement && activo !== document.body ? activo : null;
    try {
      const res = (await firstValueFrom(this.admin.producto(id))) as { data?: Registro } | Registro | null;
      const real = ((res as { data?: Registro })?.data ?? res ?? {}) as Registro;
      this.exito.set('');
      this.editando.set({ ...real, imagenUrl: real['imagenUrl'] ?? p['imagenUrl'] ?? '' });
      this.modo.set('editar');
      this.origenEdicion = origen;
      this.irAlFormulario();
    } catch (e) {
      this.mensajes.error(mensajeDe(e, 'No se pudo cargar el producto.'));
    }
  }

  /**
   * Eliminar = desactivar. `DELETE /productos/:id` es una eliminación LÓGICA: el producto pasa a estado «Inactivo»
   * y deja de mostrarse en la tienda, pero se conserva (sus ventas, lotes y kárdex siguen existiendo).
   */
  protected acciones(p: Fila): AccionFila[] {
    const id = String(p['id']);
    const nombre = String(p['nombre'] ?? id);
    return [
      { texto: 'Editar', permiso: 'inventario:gestionar', etiqueta: `producto ${nombre} (${id})`, ejecutar: () => this.editar(p) },
      { texto: 'Proveedores', permiso: 'inventario:gestionar', etiqueta: `de ${nombre}`, ejecutar: () => this.verProveedores(id) },
      {
        texto: 'Desactivar',
        permiso: 'inventario:gestionar',
        peligro: true,
        etiqueta: `producto ${nombre} (${id})`,
        deshabilitada: p['estado'] === 'I',
        confirmar: { titulo: 'Desactivar producto', mensaje: `¿Desactivar el producto ${nombre} (${id})? Dejará de mostrarse en la tienda.`, textoConfirmar: 'Desactivar' },
        ejecutar: async () => {
          await firstValueFrom(this.admin.desactivarProducto(id));
          return 'Producto desactivado.';
        },
      },
    ];
  }

  private verProveedores(id: string): void {
    this.proveedores()?.seleccionar(id);
    document.getElementById('titulo-proveedores-producto')?.scrollIntoView?.({ block: 'start' });
  }

  protected categoria(p: Fila): string {
    const c = p['categoria'] as { descripcion?: string } | string | undefined;
    return String((typeof c === 'object' ? c?.descripcion : c) ?? p['categoriaId'] ?? '');
  }
  protected imagen = (p: Fila): string => urlImagenValida(p['imagenUrl']) ?? (rutaImagen(imagenProducto(p['id'])) || IMAGEN_GENERICA);
  protected stock = (p: Fila) => estadoStock(p);
  protected situacion = (p: Fila): string => situacionCaducidad(p['proximaCaducidad'], p['diasParaCaducar']);
  protected alerta(p: Fila): string {
    const n = Number(p['diasParaCaducar']);
    if (p['diasParaCaducar'] === null || p['diasParaCaducar'] === undefined || p['diasParaCaducar'] === '' || !Number.isFinite(n)) return '';
    return n < 0 ? 'Caducado' : n <= 30 ? 'Por caducar' : '';
  }
}
