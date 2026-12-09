import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../core/api/admin.api';
import { Pagina, mensajeDe } from '../../core/models/api.models';
import { PermisosService } from '../../core/services/permisos.service';
import { MetaTabla, OpcionesPorTabla, PERMISO_TABLA, camposDesdeMeta, claveFila, columnasDe, cuerpoDesdeValores, filasDe, normalizarOpciones, puedeEscribirTabla, referenciaDe, textoCelda } from '../../features/admin/tablas/tablas.logic';
import { AccionFila, AccionesFila } from '../acciones-fila/acciones-fila';
import { Mensaje } from '../components/mensaje/mensaje';
import { ColumnaTabla, TablaDatos } from '../components/tabla-datos/tabla-datos';
import { etiquetaColumna } from '../etiquetas';
import { CampoDialogo, FormularioDialogoService, Valores } from '../formulario-dialogo/formulario-dialogo.service';
import { ConfigPantallaTabla, ajustarCampos, claveRelacion, columnasVista, cuerpoCambioEstado, diferencias, etiquetaRegistro } from './pantalla-tabla.logic';

type Fila = Record<string, unknown>;

/** `GET /admin/tablas/:t/:id` puede responder el registro o `{ data: registro }`. */
function registroDe(res: unknown): Fila {
  const r = res as Fila | null;
  const d = r?.['data'];
  if (d && typeof d === 'object' && !Array.isArray(d)) return d as Fila;
  if (!r || typeof r !== 'object' || Array.isArray(r)) throw new Error('No se encontró el registro.');
  return r;
}

/** `iniciarPantalla` de admin-generico.controller.js: una sección con su tabla, crear, editar y eliminar. */
@Component({
  selector: 'app-pantalla-tabla',
  imports: [Mensaje, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card card-body mb-4" [attr.aria-labelledby]="'titulo-' + config().tabla">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h2 class="h5 mb-0" [id]="'titulo-' + config().tabla">{{ config().titulo }}</h2>
        @if (puedeEscribir() && config().puedeCrear !== false) {
          <button type="button" class="btn btn-outline-primary" (click)="formulario('crear', {})"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nuevo</button>
        }
      </div>
      <app-mensaje tipo="error" [texto]="error()" />
      <app-mensaje tipo="exito" [texto]="exito()" />
      <app-tabla-datos [columnas]="columnas()" [filas]="filas()" [titulo]="config().titulo" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="Sin registros" [vacioMensaje]="puedeEscribir() ? 'Crea el primero con «Nuevo».' : 'Todavía no hay registros.'" (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-f let-c="columna">
          @if (c.clave === '__acciones') {
            @if (puedeEscribir()) { <app-acciones-fila [acciones]="acciones(f)" (hecho)="listar()" /> } @else { <span class="text-body-secondary">Solo lectura</span> }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class PantallaTabla implements OnInit {
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);

  readonly config = input.required<ConfigPantallaTabla>();

  protected readonly limite = 20;
  protected readonly meta = signal<MetaTabla | null>(null);
  protected readonly opcionesFk = signal<OpcionesPorTabla>({});
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);

  protected readonly puedeEscribir = computed(() => {
    const p = this.config().permisoEscritura;
    if (p) return this.permisos.puede(p);
    return puedeEscribirTabla(this.permisos.esAdm(), this.meta());
  });

  protected readonly columnas = computed<ColumnaTabla<Fila>[]>(() => {
    const cfg = this.config();
    const datos = columnasVista(this.meta(), cfg.columnas).map((c) => ({
      clave: c.nombre,
      titulo: cfg.etiquetas?.[c.nombre] ?? etiquetaColumna(c, cfg.tabla),
      valor: (f: Fila) => {
        const fmt = cfg.formato?.[c.nombre];
        if (fmt) return fmt(f[c.nombre], f) || '—';
        const fija = cfg.opcionesFijas?.[c.nombre]?.[String(f[c.nombre])];
        return fija ?? textoCelda(c, f[c.nombre], this.opcionesFk());
      },
    }));
    return [...datos, { clave: '__acciones', titulo: 'Acciones', plantilla: true }];
  });

  ngOnInit(): void {
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    this.cargando.set(true);
    try {
      const meta = (await firstValueFrom(this.admin.tablaMeta(this.config().tabla))) as MetaTabla;
      this.meta.set(meta);
      await this.cargarOpciones(meta);
      await this.listar();
    } catch (e) {
      this.cargando.set(false);
      this.error.set(mensajeDe(e, `No se pudo cargar ${this.config().titulo.toLowerCase()}.`));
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
          // Sin opciones la celda muestra el código; el formulario sigue funcionando.
          cache[t] = [];
        }
      }),
    );
    this.opcionesFk.set(cache);
  }

  async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const cfg = this.config();
      const res = (cfg.cargarFilas ? await cfg.cargarFilas() : await firstValueFrom(this.admin.tablaFilas(cfg.tabla, { page: this.pagina(), limit: this.limite }))) as Pagina<Fila> | Fila[] | null;
      this.filas.set(filasDe(res));
      const pg = !Array.isArray(res) ? res?.pagination : undefined;
      this.total.set(pg?.total ?? (pg?.totalPages ? pg.totalPages * this.limite : this.filas().length));
      this.error.set('');
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los registros.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  /** Casillas de cada relación con lo ya asignado (solo al editar: hace falta el id local). */
  private async camposRelacion(local: string): Promise<{ campos: CampoDialogo[]; antes: Record<string, string[]>; metas: Record<string, MetaTabla | null> }> {
    const campos: CampoDialogo[] = [];
    const antes: Record<string, string[]> = {};
    const metas: Record<string, MetaTabla | null> = {};
    if (!local) return { campos, antes, metas };
    for (const rel of this.config().relaciones ?? []) {
      const [existentes, opciones, meta] = await Promise.all([
        firstValueFrom(this.admin.tablaFilas(rel.tabla, { [rel.idLocal]: String(local), limit: 100 })).then(filasDe),
        firstValueFrom(this.admin.tablaFilas(rel.opcionesTabla, { limit: 200 })).then((r) => normalizarOpciones(filasDe(r).filter((f) => !rel.filtrar || rel.filtrar(f)))),
        firstValueFrom(this.admin.tablaMeta(rel.tabla)).then((m) => m as MetaTabla).catch(() => null),
      ]);
      antes[rel.tabla] = existentes.map((r) => String(r[rel.idRemoto]));
      metas[rel.tabla] = meta;
      campos.push({ nombre: `rel:${rel.tabla}`, etiqueta: rel.titulo, tipo: 'checkboxes', opciones, valor: antes[rel.tabla].slice(), ayuda: opciones.length ? '' : 'No hay opciones disponibles.' });
    }
    return { campos, antes, metas };
  }

  private async guardarRelaciones(localId: string, valores: Valores, antes: Record<string, string[]>, metas: Record<string, MetaTabla | null>): Promise<void> {
    for (const rel of this.config().relaciones ?? []) {
      if (!(rel.tabla in antes)) continue;
      const { altas, bajas } = diferencias(antes[rel.tabla], (valores[`rel:${rel.tabla}`] as string[]) ?? []);
      for (const v of altas) await firstValueFrom(this.admin.tablaCrear(rel.tabla, { [rel.idLocal]: localId, [rel.idRemoto]: v, ...(rel.camposExtra ?? {}) }));
      for (const v of bajas) await firstValueFrom(this.admin.tablaEliminar(rel.tabla, claveRelacion(metas[rel.tabla], rel, localId, v)));
    }
  }

  protected async formulario(modo: 'crear' | 'editar', fila: Fila): Promise<void> {
    const meta = this.meta();
    if (!meta) return;
    const cfg = this.config();
    const clave = claveFila(meta, fila);
    let registro: Fila = fila;
    if (modo === 'editar') {
      try {
        registro = registroDe(await firstValueFrom(this.admin.tablaFila(cfg.tabla, clave)));
      } catch (e) {
        this.error.set(mensajeDe(e, 'No se pudo cargar el registro para editarlo.'));
        return;
      }
    }
    let extra: Awaited<ReturnType<PantallaTabla['camposRelacion']>> = { campos: [], antes: {}, metas: {} };
    if (modo === 'editar' && cfg.relaciones?.length) {
      try {
        extra = await this.camposRelacion(clave);
      } catch (e) {
        this.error.set(mensajeDe(e, 'No se pudieron cargar las relaciones del registro.'));
        return;
      }
    }
    const sinGuardar = modo === 'crear' && cfg.relaciones?.length ? ` ${cfg.relaciones.map((r) => r.titulo).join(', ')}: guarda el registro para poder gestionarlo.` : '';
    const m = await this.formularios.formulario({
      titulo: modo === 'editar' ? `Editar: ${etiquetaRegistro(fila)}` : `Nuevo registro en ${cfg.titulo.toLowerCase()}`,
      mensaje: sinGuardar.trim() || undefined,
      campos: [...ajustarCampos(camposDesdeMeta(meta, registro, modo, this.opcionesFk(), cfg.tabla), cfg, modo), ...extra.campos],
      alConfirmar: async (valores) => {
        const cuerpo = cuerpoDesdeValores(meta, valores, modo);
        const r = await firstValueFrom(modo === 'editar' ? this.admin.tablaEditar(cfg.tabla, clave, cuerpo) : this.admin.tablaCrear(cfg.tabla, cuerpo));
        if (modo === 'editar') await this.guardarRelaciones(clave, valores, extra.antes, extra.metas);
        return r;
      },
      exito: cfg.mensajeExito ?? 'Registro guardado.',
    });
    if (m) {
      this.exito.set(m);
      await this.listar();
    }
  }

  protected acciones(fila: Fila): AccionFila[] {
    const cfg = this.config();
    const meta = this.meta();
    const clave = claveFila(meta, fila);
    const etiqueta = etiquetaRegistro(fila) || clave;
    const editar: AccionFila = { texto: 'Editar', etiqueta: `Editar ${etiqueta}`, ejecutar: () => this.formulario('editar', fila) };
    if (cfg.accionEliminar) {
      const a = cfg.accionEliminar(fila);
      if (!a) return [editar];
      return [editar, { texto: a.etiqueta, peligro: true, etiqueta: `${a.etiqueta} ${etiqueta}`, confirmar: { titulo: `${a.etiqueta} registro`, mensaje: a.confirmar, textoConfirmar: a.etiqueta, peligro: true }, ejecutar: async () => { await a.ejecutar(); return a.mensajeExito; } }];
    }
    return [
      editar,
      {
        texto: 'Eliminar',
        peligro: true,
        etiqueta: `Eliminar ${etiqueta}`,
        confirmar: { titulo: 'Eliminar registro', mensaje: `¿Eliminar el registro ${etiqueta}? Esta acción no se puede deshacer.`, textoConfirmar: 'Eliminar', peligro: true },
        ejecutar: async () => {
          await firstValueFrom(this.admin.tablaEliminar(cfg.tabla, clave));
          return 'Registro eliminado.';
        },
      },
    ];
  }

  /** Para `accionEliminar` de tipo «Desactivar»: PUT de la fila con el estado nuevo. */
  cambiarEstado(fila: Fila, estado: string): Promise<unknown> {
    const meta = this.meta();
    return firstValueFrom(this.admin.tablaEditar(this.config().tabla, claveFila(meta, fila), cuerpoCambioEstado(meta, fila, estado)));
  }
}
