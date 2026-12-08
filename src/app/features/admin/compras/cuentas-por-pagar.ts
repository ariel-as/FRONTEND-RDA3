import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ComprasApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { ComboboxBusqueda, OpcionCombo } from '../../../shared/components/combobox-busqueda/combobox-busqueda';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { VENCIDA, estaVencida, fechaLimite, puedePagar, totalesCxp, vistaPago } from './pagos-proveedor.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;
const LIMITE = 100;
const MAX_PAGINAS = 20;

/** Pestaña «Cuentas por pagar» (`GET /admin/cuentas-por-pagar`): totales calculados en el front. */
@Component({
  selector: 'app-cuentas-por-pagar',
  imports: [ReactiveFormsModule, CurrencyPipe, ComboboxBusqueda, TablaDatos, AccionesFila, InsigniaEstado, Mensaje],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .valor { font-size: 1.5rem; font-weight: 700; line-height: 1.1; }
    .peligro { border-color: var(--color-error); }
    .peligro .valor { color: var(--color-error); }
    :host ::ng-deep tr.fila-vencida > td { background: color-mix(in srgb, var(--color-error) 10%, var(--color-superficie)); }
    :host ::ng-deep article.fila-vencida { border-left: 4px solid var(--color-error); }
  `,
  template: `
    <app-mensaje tipo="error" [texto]="error()" />
    <section class="mb-3" aria-labelledby="titulo-totales-cxp" [attr.aria-busy]="cargando()">
      <h2 id="titulo-totales-cxp" class="visually-hidden">Resumen de cuentas por pagar</h2>
      <div class="row g-3">
        <div class="col-12 col-md-4">
          <div class="card h-100"><div class="card-body">
            <p class="small text-body-secondary mb-1"><i class="bi bi-wallet2" aria-hidden="true"></i> Total por pagar</p>
            <p class="valor mb-0">{{ cargando() ? '…' : (totales().total | currency: 'USD') }}</p>
          </div></div>
        </div>
        <div class="col-12 col-md-4">
          <div class="card h-100 peligro"><div class="card-body">
            <p class="small text-body-secondary mb-1"><i class="bi bi-exclamation-octagon-fill text-danger" aria-hidden="true"></i> Vencido</p>
            <p class="valor mb-0">{{ cargando() ? '…' : (totales().vencido | currency: 'USD') }}</p>
          </div></div>
        </div>
        <div class="col-12 col-md-4">
          <div class="card h-100"><div class="card-body">
            <p class="small text-body-secondary mb-1"><i class="bi bi-receipt" aria-hidden="true"></i> Órdenes pendientes</p>
            <p class="valor mb-0">{{ cargando() ? '…' : totales().pendientes }}</p>
          </div></div>
        </div>
      </div>
    </section>

    <section class="card card-body mb-4" aria-labelledby="titulo-cxp">
      <h2 id="titulo-cxp" class="h5">Cuentas por pagar</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); cargar()">
        <div class="col-12 col-md-5">
          <app-combobox-busqueda etiqueta="Proveedor" [opciones]="proveedores()" [formControl]="proveedor" (elegido)="cargar()" />
        </div>
        <div class="col-12 col-md-auto pf-accion-campo">
          <div class="form-check gap-2">
            <input id="cxp-vencidas" class="form-check-input mt-0" type="checkbox" [formControl]="soloVencidas" (change)="cargar()" />
            <label class="form-check-label" for="cxp-vencidas">Solo vencidas</label>
          </div>
        </div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="submit" class="btn btn-outline-primary">Filtrar</button>
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Cuentas por pagar" [cargando]="cargando()" [claseFila]="claseFila" vacioTitulo="No hay cuentas por pagar 🎉" vacioMensaje="Todas las órdenes recibidas están pagadas. Si filtraste, prueba con «Limpiar».">
        <ng-template #celda let-f let-c="columna">
          @switch (c.clave) {
            @case ('estadoPago') {
              <span class="d-inline-flex flex-wrap gap-1">
                @if (vista(f); as v) {
                  <app-insignia-estado [vista]="v" />
                }
                @if (vencida(f)) {
                  <app-insignia-estado [vista]="insigniaVencida" />
                }
              </span>
            }
            @case ('acciones') {
              <app-acciones-fila [acciones]="acciones(f)" />
            }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class CuentasPorPagar {
  private readonly api = inject(ComprasApi);
  private readonly permisos = inject(PermisosService);

  readonly proveedores = input<OpcionCombo[]>([]);
  /** Cambia cuando se registra un pago en otra parte de Compras: se vuelve a cargar. */
  readonly recarga = input(0);
  readonly pagar = output<Fila>();

  protected readonly proveedor = new FormControl('', { nonNullable: true });
  protected readonly soloVencidas = new FormControl(false, { nonNullable: true });
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly totales = computed(() => totalesCxp(this.filas()));
  protected readonly insigniaVencida = VENCIDA;
  protected readonly vista = vistaPago;
  protected readonly vencida = estaVencida;
  protected readonly claseFila = (f: Fila): string => (estaVencida(f) ? 'fila-vencida' : '');

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'id', titulo: 'Orden', valor: (f) => String(f['id'] ?? '') },
    { clave: 'proveedor', titulo: 'Proveedor', valor: (f) => String((f['proveedor'] as Fila | null)?.['nombre'] ?? f['proveedor'] ?? f['proveedorId'] ?? '') },
    { clave: 'valorRecibido', titulo: 'Recibido', clase: 'text-end', valor: (f) => formatearPrecio(f['valorRecibido']) },
    { clave: 'totalPagado', titulo: 'Pagado', clase: 'text-end', valor: (f) => formatearPrecio(f['totalPagado']) },
    { clave: 'notasCredito', titulo: 'NC', clase: 'text-end', valor: (f) => formatearPrecio(f['notasCredito']) },
    { clave: 'saldo', titulo: 'Saldo', clase: 'text-end fw-semibold', valor: (f) => formatearPrecio(f['saldo']) },
    { clave: 'fechaVencPago', titulo: 'Fecha límite', valor: (f) => fechaLimite(f) },
    { clave: 'estadoPago', titulo: 'Estado', plantilla: true, insignia: false },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  constructor() {
    effect(() => {
      this.recarga();
      untracked(() => void this.cargar());
    });
  }

  private readonly peticiones = new UltimaPeticion();
  /** Trae todas las páginas (limit 100) para sumar los totales en el front. */
  protected async cargar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    this.error.set('');
    try {
      const base = { limit: LIMITE, ...(this.proveedor.value ? { proveedorId: this.proveedor.value } : {}), ...(this.soloVencidas.value ? { vencidas: 'S' } : {}) };
      const todas: Fila[] = [];
      for (let page = 1; page <= MAX_PAGINAS; page++) {
        const r = (await firstValueFrom(this.api.cuentasPorPagar({ ...base, page }))) as Pagina<Fila> | Fila[] | null;
        if (!vigente()) return;
        const filas = lista<Fila>(r as never);
        todas.push(...filas);
        const total = !Array.isArray(r) ? r?.pagination?.total : undefined;
        if (filas.length < LIMITE || total === undefined || todas.length >= total) break;
      }
      this.filas.set(todas);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar las cuentas por pagar.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }

  protected limpiar(): void {
    this.proveedor.setValue('');
    this.soloVencidas.setValue(false);
    void this.cargar();
  }

  protected acciones(f: Fila): AccionFila[] {
    const id = String(f['id']);
    return puedePagar(f) && this.permisos.puede('compras:pagar')
      ? [{ texto: 'Registrar pago', permiso: 'compras:pagar', etiqueta: `Registrar pago de la orden ${id}`, principal: true, ejecutar: () => void this.pagar.emit(f) }]
      : [];
  }
}
