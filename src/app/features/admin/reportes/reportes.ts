import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ReportesApi } from '../../../core/api/fase2.api';
import { mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Grafico, REPORTES, Seccion, Tarjeta, errorRango, parametrosDe, presentar, rangoInicial, usaRango } from './reportes.logic';

/** `/admin/reportes` (admin-reportes.controller.js): reporte por tipo y rango, gráfico de barras con etiquetas y CSV. */
@Component({
  selector: 'app-reportes',
  imports: [PageHeader, Mensaje, EstadoVacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Reportes" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Reportes' }]">
      <p descripcion class="mb-0">Elige un reporte y su rango de fechas; puedes descargarlo en CSV.</p>
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-filtros-reporte">
      <h2 id="titulo-filtros-reporte" class="visually-hidden">Filtros del reporte</h2>
      @if (!opciones().length) {
        <app-estado-vacio titulo="Sin reportes disponibles" mensaje="Tu rol no tiene permiso para ver reportes." />
      } @else {
        <form class="row g-2 align-items-start" (submit)="$event.preventDefault(); ver()">
          <div class="col-12 col-md-4">
            <label class="form-label" for="reporte-tipo">Reporte</label>
            <select class="form-select" id="reporte-tipo" [value]="tipo()" (change)="elegir($any($event.target).value)">
              @for (r of opciones(); track r[0]) { <option [value]="r[0]">{{ r[1] }}</option> }
            </select>
          </div>
          @if (conRango()) {
            <div class="col-6 col-md-3">
              <label class="form-label" for="reporte-desde">Desde</label>
              <input class="form-control" type="date" id="reporte-desde" [value]="desde()" (change)="desde.set($any($event.target).value)" [class.is-invalid]="!!rangoMal()" [attr.aria-describedby]="rangoMal() ? 'reporte-rango-error' : null" />
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label" for="reporte-hasta">Hasta</label>
              <input class="form-control" type="date" id="reporte-hasta" [value]="hasta()" (change)="hasta.set($any($event.target).value)" />
            </div>
          } @else {
            <p class="col-12 col-md-6 text-muted small mb-2 align-self-end" id="reporte-sin-rango"><i class="bi bi-info-circle" aria-hidden="true"></i> Muestra el inventario actual</p>
          }
          <div class="col-12 col-md-2 d-flex gap-2 pf-accion-campo">
            <button type="submit" class="btn btn-primary" [disabled]="cargando()">
              @if (cargando()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } Ver
            </button>
            <button type="button" class="btn btn-outline-secondary" [disabled]="!listoCsv() || descargando()" [title]="listoCsv() ? 'Descargar en CSV' : 'Primero pulsa «Ver»'" (click)="csv()">
              @if (descargando()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } @else { <i class="bi bi-download" aria-hidden="true"></i> } CSV
            </button>
          </div>
          @if (rangoMal()) { <div id="reporte-rango-error" class="col-12 text-danger small" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ rangoMal() }}</div> }
        </form>
      }
    </section>
    <section class="card card-body mb-4" aria-labelledby="titulo-resultado-reporte" [attr.aria-busy]="cargando()">
      <h2 id="titulo-resultado-reporte" class="h5">{{ titulo() }}</h2>
      @if (cargando()) {
        <div class="placeholder-glow" aria-hidden="true"><span class="placeholder col-12 mb-2"></span><span class="placeholder col-10 mb-2"></span><span class="placeholder col-8"></span></div>
      } @else if (seccion(); as s) {
        @if (tarjetas().length) {
          <div class="row g-3 mb-3">
            @for (t of tarjetas(); track t.etiqueta) {
              <div class="col-12 col-md-4">
                <div class="card h-100 border-{{ t.tono }}-subtle">
                  <div class="card-body d-flex align-items-center gap-3">
                    <i class="bi bi-{{ t.icono }} fs-2 text-{{ t.tono }}-emphasis" aria-hidden="true"></i>
                    <div><div class="fs-3 fw-bold lh-1">{{ t.valor }}</div><div class="small text-body-secondary">{{ t.etiqueta }}</div></div>
                  </div>
                </div>
              </div>
            }
          </div>
        }
        @if (grafico(); as g) {
          <figure class="mb-3" [attr.aria-label]="'Gráfico: ' + titulo()">
            <figcaption class="small text-body-secondary mb-1">{{ g.valor }} por {{ g.etiqueta }}</figcaption>
            @for (b of g.barras; track $index) {
              <div class="d-flex align-items-center gap-2 small mb-1">
                <span class="text-truncate" style="min-width: 7rem; max-width: 12rem">
                  @if (b.icono) { <i class="bi bi-{{ b.icono }} text-{{ b.tono }}-emphasis" aria-hidden="true"></i> }
                  {{ b.texto }}
                </span>
                <span class="border border-dark-subtle rounded-1" [class]="'bg-' + (b.tono || 'primary')" style="height: .9rem" [style.width.%]="b.pct * 0.7" aria-hidden="true"></span>
                <span class="fw-semibold">{{ g.dinero ? '$' + b.valor.toFixed(2) : b.valor }}</span>
              </div>
            }
          </figure>
        }
        @if (s.lineas.length) {
          <dl class="row mb-3">
            @for (l of s.lineas; track $index) { <dt class="col-sm-4">{{ l.etiqueta }}</dt><dd class="col-sm-8">{{ l.valor }}</dd> }
          </dl>
        }
        @for (t of s.tablas; track $index) {
          <h3 class="h6">{{ t.titulo }}</h3>
          <div class="table-responsive mb-3">
            <table class="table table-sm table-striped align-middle">
              <caption class="visually-hidden">{{ t.titulo }}</caption>
              <thead><tr>@for (c of t.columnas; track $index) { <th scope="col">{{ c }}</th> }</tr></thead>
              <tbody>
                @for (f of t.filas; track $index; let i = $index) {
                  <tr>
                    @for (v of f; track $index) {
                      <td>
                        @if ($index === t.colInsignia) { <span class="badge text-bg-{{ t.tonos?.[i] }}">{{ v }}</span> } @else { {{ v }} }
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @if (!s.lineas.length && !s.tablas.length) { <app-estado-vacio titulo="Sin datos" mensaje="No hay datos en ese rango. Prueba con otras fechas." /> }
      } @else {
        <p class="text-body-secondary mb-0">Elige un reporte y su rango de fechas.</p>
      }
    </section>
  `,
})
export class Reportes {
  private readonly api = inject(ReportesApi);
  private readonly permisos = inject(PermisosService);

  protected readonly opciones = computed(() => REPORTES.filter(([, , p]) => this.permisos.puede(p)));
  protected readonly tipo = signal(this.opciones()[0]?.[0] ?? '');
  protected readonly desde = signal(rangoInicial().desde);
  protected readonly hasta = signal(rangoInicial().hasta);
  protected readonly conRango = computed(() => usaRango(this.tipo()));
  protected readonly titulo = signal('Resultado');
  protected readonly seccion = signal<Seccion | null>(null);
  protected readonly grafico = signal<Grafico | null>(null);
  protected readonly tarjetas = signal<Tarjeta[]>([]);
  protected readonly cargando = signal(false);
  protected readonly descargando = signal(false);
  protected readonly listoCsv = signal(false);
  protected readonly rangoMal = signal('');
  protected readonly error = signal('');
  protected readonly exito = signal('');

  protected elegir(tipo: string): void {
    this.tipo.set(tipo);
    this.listoCsv.set(false);
    this.rangoMal.set('');
  }

  protected async ver(): Promise<void> {
    this.error.set('');
    this.exito.set('');
    this.rangoMal.set(this.conRango() ? errorRango(this.desde(), this.hasta()) : '');
    if (this.rangoMal()) {
      document.getElementById('reporte-desde')?.focus();
      return;
    }
    const titulo = REPORTES.find(([v]) => v === this.tipo())?.[1] || 'Reporte';
    this.titulo.set(titulo);
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.ver(this.tipo(), parametrosDe(this.tipo(), this.desde(), this.hasta())))) as { data?: unknown } | null;
      const datos = r?.data ?? r;
      const p = presentar(this.tipo(), datos);
      this.tarjetas.set(p.tarjetas);
      this.grafico.set(p.grafico);
      this.seccion.set(p.seccion);
      this.exito.set(`Reporte «${titulo}» cargado.`);
      this.listoCsv.set(true);
    } catch (e) {
      this.grafico.set(null);
      this.tarjetas.set([]);
      this.seccion.set(null);
      this.error.set(mensajeDe(e, 'No se pudo cargar el reporte.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected async csv(): Promise<void> {
    this.descargando.set(true);
    try {
      const texto = await firstValueFrom(this.api.csv(this.tipo(), parametrosDe(this.tipo(), this.desde(), this.hasta())));
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(new Blob([typeof texto === 'string' ? texto : JSON.stringify(texto)], { type: 'text/csv;charset=utf-8' }));
      enlace.download = `reporte-${this.tipo()}.csv`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      URL.revokeObjectURL(enlace.href);
      this.exito.set('CSV descargado.');
    } catch (e) {
      this.error.set(mensajeDe(e, 'Este reporte no se pudo descargar en CSV.'));
    } finally {
      this.descargando.set(false);
    }
  }
}
