import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { Pagina, mensajeDe } from '../../../core/models/api.models';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { etiquetaColumna } from '../../../shared/etiquetas';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import {
  EntradaTabla, MetaTabla, OpcionesPorTabla, PERMISO_TABLA, camposDesdeMeta, claveFila, columnasDe, cuerpoDesdeValores, filasDe, nombreTabla,
  normalizarOpciones, normalizarTablas, puedeEscribirTabla, referenciaDe, textoCelda,
} from './tablas.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;

/**
 * `/admin/tablas` (admin-tablas y admin-generico): cualquier tabla del backend con su formulario dinámico.
 * `?tabla=<nombre>` (o `data.tabla` de la ruta) abre esa tabla directamente: es el comodín del menú
 * para las pantallas que aún no están migradas.
 */
@Component({
  selector: 'app-tablas',
  imports: [PageHeader, TablaDatos, AccionesFila, BotonAccion, Mensaje],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header [titulo]="titulo()" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: titulo() }]">
      @if (puedeEscribir()) {
        <app-boton-accion accion icono="plus-lg" (pulsado)="crear()">Nuevo registro</app-boton-accion>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />

    <div class="row g-2 align-items-start mb-3">
      <div class="col-12 col-md-6 col-lg-4">
        <label class="form-label" for="selector-tabla">Tabla</label>
        <select id="selector-tabla" class="form-select" [value]="tabla()" (change)="elegir($any($event.target).value)">
          <option value="">Selecciona una tabla</option>
          @for (g of grupos(); track g.grupo) {
            <optgroup [label]="g.grupo">
              @for (t of g.tablas; track t.tabla) {
                <option [value]="t.tabla" [selected]="t.tabla === tabla()">{{ nombre(t.tabla) }}{{ t.lectura ? ' (solo lectura)' : '' }}</option>
              }
            </optgroup>
          }
        </select>
      </div>
      @for (f of filtros(); track f.nombre) {
        <div class="col-6 col-md-3 col-lg-2">
          <label class="form-label" [for]="'filtro-' + f.nombre">{{ f.etiqueta }}</label>
          <select [id]="'filtro-' + f.nombre" class="form-select" [value]="valoresFiltro()[f.nombre] ?? ''" (change)="filtrar(f.nombre, $any($event.target).value)">
            <option value="">Todos</option>
            @for (o of f.opciones; track o.valor) {
              <option [value]="o.valor">{{ o.texto }}</option>
            }
          </select>
        </div>
      }
      @if (hayFiltros()) {
        <div class="col-12 col-md-auto pf-accion-campo"><button type="button" class="btn btn-outline-secondary" (click)="limpiarFiltros()">Limpiar</button></div>
      }
    </div>

    @if (tabla()) {
      <app-tabla-datos
        [columnas]="columnas()"
        [filas]="filas()"
        [titulo]="titulo()"
        [cargando]="cargando()"
        [servidor]="true"
        [totalServidor]="total()"
        [paginaServidor]="pagina()"
        [tamPagina]="limite"
        vacioTitulo="No hay registros"
        vacioMensaje="Esta tabla no tiene registros con esos filtros."
        (busquedaCambio)="texto.set($event)"
        (paginaCambio)="irAPagina($event)"
      >
        <ng-template #celda let-fila let-c="columna">
          @if (c.clave === '__acciones') {
            <app-acciones-fila [acciones]="acciones(fila)" (hecho)="listar()" />
          }
        </ng-template>
      </app-tabla-datos>
    }
  `,
})
export class Tablas implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permisos = inject(PermisosService);
  private readonly mensajes = inject(MensajesService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly consulta = toSignal(this.ruta.queryParamMap);

  protected readonly limite = 20;
  protected readonly entradas = signal<EntradaTabla[]>([]);
  protected readonly tabla = signal('');
  protected readonly meta = signal<MetaTabla | null>(null);
  protected readonly opcionesFk = signal<OpcionesPorTabla>({});
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly texto = signal('');
  protected readonly valoresFiltro = signal<Record<string, string>>({});

  protected readonly entrada = computed(() => this.entradas().find((e) => e.tabla === this.tabla()));
  protected readonly titulo = computed(() => {
    const dato = this.ruta.snapshot.data['titulo'] as string | undefined;
    const t = this.tabla();
    const base = dato && this.ruta.snapshot.data['tabla'] === t ? dato : t ? nombreTabla(t) : 'Otras tablas';
    return base + (this.entrada()?.lectura ? ' (solo lectura)' : '');
  });
  protected readonly grupos = computed(() => {
    const mapa = new Map<string, EntradaTabla[]>();
    for (const e of this.entradas()) mapa.set(e.grupo, [...(mapa.get(e.grupo) ?? []), e]);
    return [...mapa.entries()].map(([grupo, tablas]) => ({ grupo, tablas }));
  });
  protected readonly puedeEscribir = computed(() => puedeEscribirTabla(this.permisos.esAdm(), this.meta(), this.entrada()?.lectura));

  protected readonly columnas = computed<ColumnaTabla<Fila>[]>(() => {
    const columnas = columnasDe(this.meta());
    const nombre = this.tabla();
    const datos: ColumnaTabla<Fila>[] = columnas.map((c) => ({ clave: c.nombre, titulo: etiquetaColumna(c, nombre), valor: (f) => textoCelda(c, f[c.nombre], this.opcionesFk()) }));
    return [...datos, { clave: '__acciones', titulo: 'Acciones', plantilla: true }];
  });

  /** Filtros por las columnas con valores fijos o referencias (mismos parámetros que la API: `?campo=valor`). */
  protected readonly filtros = computed(() =>
    columnasDe(this.meta())
      .map((c) => ({ nombre: c.nombre, etiqueta: etiquetaColumna(c, this.tabla()), opciones: Array.isArray(c.opciones) && c.opciones.length ? normalizarOpciones(c.opciones, c.nombre) : (this.opcionesFk()[referenciaDe(c)] ?? []) }))
      .filter((f) => f.opciones.length > 0 && f.opciones.length <= 30)
      .slice(0, 4),
  );
  protected readonly hayFiltros = computed(() => Object.values(this.valoresFiltro()).some(Boolean));

  ngOnInit(): void {
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    try {
      this.entradas.set(normalizarTablas(await firstValueFrom(this.admin.tablas())));
      if (!this.entradas().length) throw new Error('vacío');
    } catch (e) {
      this.error.set(e instanceof Error && e.message === 'vacío' ? 'La API no devolvió tablas.' : mensajeDe(e, 'No se pudieron cargar las tablas.'));
      return;
    }
    const pedida = this.consulta()?.get('tabla') ?? (this.ruta.snapshot.data['tabla'] as string | undefined);
    const elegida = this.entradas().find((e) => e.tabla === pedida) ?? this.entradas()[0];
    await this.abrir(elegida.tabla);
  }

  protected nombre = nombreTabla;

  /** Cambia de tabla: la URL lleva `?tabla=` para que el botón atrás y los enlaces funcionen. */
  protected elegir(tabla: string): void {
    if (!tabla) return;
    void this.router.navigate(['/admin/tablas'], { queryParams: { tabla } });
    void this.abrir(tabla);
  }

  private async abrir(tabla: string): Promise<void> {
    this.tabla.set(tabla);
    this.error.set('');
    this.pagina.set(1);
    this.texto.set('');
    this.valoresFiltro.set({});
    this.filas.set([]);
    this.meta.set(null);
    this.cargando.set(true);
    try {
      const meta = (await firstValueFrom(this.admin.tablaMeta(tabla))) as MetaTabla;
      this.meta.set(meta);
      await this.cargarOpciones(meta);
      await this.listar();
    } catch (e) {
      this.cargando.set(false);
      this.error.set(mensajeDe(e, 'No se pudo cargar la pantalla.'));
    }
  }

  private async cargarOpciones(meta: MetaTabla): Promise<void> {
    const refs = [...new Set(columnasDe(meta).map(referenciaDe).filter(Boolean))].filter((t) => !PERMISO_TABLA[t] || this.permisos.puede(PERMISO_TABLA[t]));
    const cache: OpcionesPorTabla = {};
    await Promise.all(
      refs.map(async (t) => {
        try {
          cache[t] = normalizarOpciones(await firstValueFrom(this.admin.tablaOpciones(t)));
        } catch {
          cache[t] = [];
        }
      }),
    );
    this.opcionesFk.set(cache);
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const tabla = this.tabla();
    if (!tabla) return;
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const params: Record<string, string | number> = { page: this.pagina(), limit: this.limite };
      Object.entries(this.valoresFiltro()).forEach(([k, v]) => v && (params[k] = v));
      const res = (await firstValueFrom(this.admin.tablaFilas(tabla, params))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      let filas = filasDe(res);
      const q = this.texto().trim().toLowerCase();
      // La búsqueda filtra la página cargada; los filtros y la paginación los resuelve la API.
      if (q) filas = filas.filter((f) => columnasDe(this.meta()).some((c) => textoCelda(c, f[c.nombre], this.opcionesFk()).toLowerCase().includes(q)));
      this.filas.set(filas);
      const pg = !Array.isArray(res) ? res?.pagination : undefined;
      this.total.set(pg?.total ?? (pg?.totalPages ? pg.totalPages * this.limite : filas.length));
      if (pg?.page) this.pagina.set(pg.page);
      this.error.set('');
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar los registros.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }

  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }
  protected filtrar(nombre: string, valor: string): void {
    this.valoresFiltro.update((f) => ({ ...f, [nombre]: valor }));
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiarFiltros(): void {
    this.valoresFiltro.set({});
    this.pagina.set(1);
    void this.listar();
  }

  protected crear(): Promise<void> {
    return this.formulario('crear', {});
  }

  /** Crear y editar comparten el formulario dinámico generado desde la meta. */
  private async formulario(modo: 'crear' | 'editar', fila: Fila): Promise<void> {
    const meta = this.meta();
    if (!meta) return;
    const tabla = this.tabla();
    const clave = claveFila(meta, fila);
    const m = await this.formularios.formulario({
      titulo: modo === 'editar' ? `Editar ${nombreTabla(tabla).toLowerCase()}` : `Nuevo registro en ${nombreTabla(tabla).toLowerCase()}`,
      campos: camposDesdeMeta(meta, fila, modo, this.opcionesFk(), tabla),
      alConfirmar: (valores) => {
        const cuerpo = cuerpoDesdeValores(meta, valores, modo);
        return firstValueFrom(modo === 'editar' ? this.admin.tablaEditar(tabla, clave, cuerpo) : this.admin.tablaCrear(tabla, cuerpo));
      },
      exito: 'Registro guardado.',
    });
    if (m) {
      this.mensajes.exito(m);
      await this.listar();
    }
  }

  protected acciones(fila: Fila): AccionFila[] {
    const meta = this.meta();
    const clave = claveFila(meta, fila);
    const etiqueta = String(fila['nombre'] ?? fila['descripcion'] ?? fila['login'] ?? fila['id'] ?? clave);
    const tabla = this.tabla();
    if (!this.puedeEscribir()) {
      return [{ texto: 'Ver detalle', etiqueta, ejecutar: () => this.detalle.ver(`Detalle de ${nombreTabla(tabla).toLowerCase()}`, () => firstValueFrom(this.admin.tablaFila(tabla, clave))) }];
    }
    return [
      { texto: 'Editar', etiqueta, ejecutar: () => this.formulario('editar', fila) },
      {
        // DELETE real (solo en tablas CRUD), con confirmación.
        texto: 'Eliminar',
        peligro: true,
        etiqueta,
        confirmar: { titulo: 'Eliminar registro', mensaje: `¿Eliminar el registro ${etiqueta}? Esta acción no se puede deshacer.`, textoConfirmar: 'Eliminar' },
        ejecutar: async () => {
          await firstValueFrom(this.admin.tablaEliminar(tabla, clave));
          return 'Registro eliminado.';
        },
      },
    ];
  }
}
