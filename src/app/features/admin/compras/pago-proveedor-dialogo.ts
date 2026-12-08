import { CurrencyPipe, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { CajaApi, ComprasApi } from '../../../core/api/fase2.api';
import { mensajeDe } from '../../../core/models/api.models';
import { formatearPrecio } from '../../../core/models/presentacion';
import { AyudaInfo } from '../../../shared/components/ayuda-info/ayuda-info';
import { BotonAccion } from '../../../shared/components/boton-accion/boton-accion';
import { DialogoService } from '../../../shared/components/dialogo-confirmacion/dialogo.service';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { MetodoPagoProveedor, ValoresPago, cuerpoPago, erroresPago, estaVencida, fechaLimite, nombreMetodo, saldoDe } from './pagos-proveedor.logic';

type Fila = Record<string, unknown>;

/** Diálogo «Registrar pago» de una orden de compra (`POST /admin/compras/:id/pagos`). */
@Component({
  selector: 'app-pago-proveedor-dialogo',
  imports: [ReactiveFormsModule, CurrencyPipe, BotonAccion, Mensaje, AyudaInfo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    dialog { border: 1px solid var(--color-borde); border-radius: .5rem; background: var(--color-superficie); color: var(--color-texto); max-width: min(34rem, calc(100vw - 2rem)); width: 100%; padding: 1.5rem; max-height: calc(100dvh - 2rem); overflow-y: auto; }
    dialog::backdrop { background: rgb(0 0 0 / 0.6); }
    .saldo { font-size: 1.75rem; font-weight: 700; line-height: 1.1; }
    .metodo { min-height: 44px; display: flex; align-items: center; gap: .5rem; padding: .5rem .75rem; border: 1px solid var(--color-borde); border-radius: .5rem; cursor: pointer; flex: 1 1 10rem; }
    .metodo:has(input:checked) { border-color: var(--color-accion-primaria); border-width: 2px; }
    .metodo input { width: 1.25rem; height: 1.25rem; margin: 0; }
  `,
  template: `
    <dialog #dialogo role="dialog" aria-modal="true" aria-labelledby="pp-titulo" aria-describedby="pp-resumen" (cancel)="$event.preventDefault(); cancelar()">
      <h2 id="pp-titulo" class="h5">Registrar pago · orden N.º {{ id() }}</h2>
      <div id="pp-resumen" class="mb-3">
        <p class="mb-1 text-body-secondary">Proveedor: <span class="text-body fw-semibold">{{ proveedor() }}</span></p>
        <p class="mb-0 small text-body-secondary">Saldo pendiente</p>
        <p class="saldo mb-1">{{ saldo() | currency: 'USD' }}</p>
        <p class="mb-0 small" [class.text-danger]="vencida()">
          @if (vencida()) {
            <i class="bi bi-exclamation-octagon-fill" aria-hidden="true"></i> Vencida · fecha límite {{ limite() }}
          } @else {
            Fecha límite: {{ limite() }}
          }
        </p>
      </div>

      <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="mb-3">
          <label class="form-label" for="pp-monto">Monto <span aria-hidden="true">*</span><span class="visually-hidden">obligatorio</span></label>
          <div class="d-flex gap-2 align-items-start">
            <div class="input-group">
              <span class="input-group-text">$</span>
              <input id="pp-monto" class="form-control" type="number" inputmode="decimal" step="0.01" min="0.01" [max]="saldo()" placeholder="Ej.: 150.00" formControlName="monto" [class.is-invalid]="ver('monto')" [attr.aria-invalid]="ver('monto') ? 'true' : null" [attr.aria-describedby]="ver('monto') ? 'pp-monto-error' : null" />
            </div>
            <button type="button" class="btn btn-sm btn-outline-secondary text-nowrap" style="min-height: 44px" (click)="pagarTodo()">Pagar todo</button>
          </div>
          @if (ver('monto')) {
            <div id="pp-monto-error" class="small text-danger mt-1" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ errores().monto }}</div>
          }
        </div>

        <fieldset class="mb-3">
          <legend class="form-label fs-6">Método de pago</legend>
          <div class="d-flex flex-wrap gap-2">
            <label class="metodo"><input type="radio" class="form-check-input" formControlName="metodoPago" value="TR" /> <i class="bi bi-bank" aria-hidden="true"></i> Transferencia</label>
            <label class="metodo"><input type="radio" class="form-check-input" formControlName="metodoPago" value="EF" /> <i class="bi bi-cash-stack" aria-hidden="true"></i> Efectivo</label>
          </div>
        </fieldset>

        @if (metodo() === 'TR') {
          <div class="mb-3">
            <label class="form-label d-inline-flex align-items-center gap-1" for="pp-referencia">Referencia <span aria-hidden="true">*</span><span class="visually-hidden">obligatorio</span>
              <app-ayuda-info texto="Número del comprobante bancario" etiqueta="Referencia" />
            </label>
            <input id="pp-referencia" class="form-control" type="text" maxlength="60" placeholder="Ej.: TRF-0045821" formControlName="referencia" [class.is-invalid]="ver('referencia')" [attr.aria-invalid]="ver('referencia') ? 'true' : null" [attr.aria-describedby]="ver('referencia') ? 'pp-referencia-error' : null" />
            @if (ver('referencia')) {
              <div id="pp-referencia-error" class="small text-danger mt-1" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ errores().referencia }}</div>
            }
          </div>
        } @else {
          <div class="mb-3" aria-live="polite">
            @if (cargandoCaja()) {
              <p class="small text-body-secondary mb-0"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Consultando la caja…</p>
            } @else if (efectivo() === null) {
              <div class="alert alert-warning mb-0" role="alert"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i> No hay un turno de caja abierto. Abre la caja para pagar en efectivo o elige Transferencia.</div>
            } @else {
              <p class="mb-0"><i class="bi bi-cash-stack" aria-hidden="true"></i> Efectivo disponible en caja: <strong>{{ efectivo() | currency: 'USD' }}</strong></p>
            }
          </div>
        }

        <div class="mb-3">
          <label class="form-label" for="pp-observacion">Observación (opcional)</label>
          <textarea id="pp-observacion" class="form-control" rows="2" maxlength="200" formControlName="observacion" [class.is-invalid]="ver('observacion')" [attr.aria-describedby]="ver('observacion') ? 'pp-observacion-error' : 'pp-observacion-ayuda'"></textarea>
          <div id="pp-observacion-ayuda" class="form-text">Hasta 200 caracteres.</div>
          @if (ver('observacion')) {
            <div id="pp-observacion-error" class="small text-danger" role="alert">{{ errores().observacion }}</div>
          }
        </div>

        <app-mensaje tipo="error" [texto]="errorServidor()" />
        <div class="d-flex flex-wrap justify-content-end gap-2">
          <button type="button" class="btn btn-outline-secondary" (click)="cancelar()">Cancelar</button>
          <app-boton-accion type="submit" icono="cash-coin" [cargando]="guardando()" [deshabilitado]="sinCaja()" motivo="No hay un turno de caja abierto para pagar en efectivo." textoCargando="Registrando…">Guardar pago</app-boton-accion>
        </div>
      </form>
    </dialog>
  `,
})
export class PagoProveedorDialogo implements OnInit {
  private readonly api = inject(ComprasApi);
  private readonly caja = inject(CajaApi);
  private readonly confirmacion = inject(DialogoService);
  private readonly doc = inject(DOCUMENT);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  readonly orden = input.required<Fila>();
  readonly guardado = output<string>();
  readonly cerrar = output<void>();

  protected readonly form = new FormGroup({
    monto: new FormControl<string | number | null>('', { nonNullable: true }),
    metodoPago: new FormControl<MetodoPagoProveedor>('TR', { nonNullable: true }),
    referencia: new FormControl('', { nonNullable: true }),
    observacion: new FormControl('', { nonNullable: true }),
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly id = computed(() => String(this.orden()['id'] ?? ''));
  protected readonly proveedor = computed(() => {
    const p = this.orden()['proveedor'];
    return String((p && typeof p === 'object' ? (p as Fila)['nombre'] : p) ?? this.orden()['proveedorId'] ?? '');
  });
  protected readonly saldo = computed(() => saldoDe(this.orden()));
  protected readonly vencida = computed(() => estaVencida(this.orden()));
  protected readonly limite = computed(() => fechaLimite(this.orden()));
  protected readonly metodo = computed(() => this.valores().metodoPago ?? 'TR');

  protected readonly efectivo = signal<number | null>(null);
  protected readonly cargandoCaja = signal(false);
  private cajaConsultada = false;
  protected readonly sinCaja = computed(() => this.metodo() === 'EF' && !this.cargandoCaja() && this.efectivo() === null);

  protected readonly errores = computed(() => erroresPago(this.valores() as ValoresPago, this.saldo(), this.efectivo()));
  protected readonly guardando = signal(false);
  protected readonly errorServidor = signal('');
  private readonly intento = signal(false);
  private previo: Element | null = null;

  constructor() {
    effect(() => {
      if (this.metodo() === 'EF' && !this.cajaConsultada) void this.consultarCaja();
    });
  }

  ngOnInit(): void {
    this.previo = this.doc.activeElement;
    const el = this.dialogo().nativeElement;
    if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
    setTimeout(() => this.doc.getElementById('pp-monto')?.focus());
  }

  /** Error visible de un campo: tras tocarlo o al intentar guardar (validación en vivo). */
  protected ver(campo: keyof ReturnType<typeof erroresPago>): boolean {
    const c = this.form.controls[campo];
    return !!this.errores()[campo] && (this.intento() || c.dirty || c.touched);
  }

  protected pagarTodo(): void {
    this.form.controls.monto.setValue(this.saldo().toFixed(2));
    this.form.controls.monto.markAsDirty();
  }

  private async consultarCaja(): Promise<void> {
    this.cajaConsultada = true;
    this.cargandoCaja.set(true);
    try {
      const turno = (await firstValueFrom(this.caja.turnoAbierto())) as Fila | null;
      this.efectivo.set(turno ? Number(turno['saldoFinal'] ?? 0) : null);
    } catch (e) {
      this.efectivo.set(null);
      this.errorServidor.set(mensajeDe(e, 'No se pudo consultar la caja.'));
    } finally {
      this.cargandoCaja.set(false);
    }
  }

  protected async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.intento.set(true);
    const errores = this.errores();
    const primero = (['monto', 'referencia', 'observacion'] as const).find((k) => errores[k]);
    if (primero) {
      this.doc.getElementById(`pp-${primero}`)?.focus();
      return;
    }
    if (this.sinCaja()) return;
    const v = this.form.getRawValue();
    const ok = await this.confirmacion.confirmar({
      titulo: `Pago de la orden ${this.id()}`,
      mensaje: `Se registrará un pago de ${formatearPrecio(v.monto)} por ${nombreMetodo(v.metodoPago)}. No se puede anular.`,
      resumen: [`Proveedor: ${this.proveedor()}`, ...(v.metodoPago === 'TR' ? [`Referencia: ${v.referencia.trim()}`] : [])],
      textoConfirmar: 'Registrar pago',
    });
    if (!ok) return;
    this.guardando.set(true);
    this.errorServidor.set('');
    try {
      await firstValueFrom(this.api.registrarPago(this.id(), cuerpoPago(v)));
      this.cerrarDialogo();
      this.guardado.emit(`Pago de ${formatearPrecio(v.monto)} registrado en la orden ${this.id()}.`);
    } catch (e) {
      this.errorServidor.set(mensajeDe(e, 'No se pudo registrar el pago.'));
    } finally {
      this.guardando.set(false);
    }
  }

  protected cancelar(): void {
    if (this.guardando()) return;
    this.cerrarDialogo();
    this.cerrar.emit();
  }

  private cerrarDialogo(): void {
    const el = this.dialogo().nativeElement;
    if (typeof el.close === 'function') el.close();
    if (this.previo instanceof HTMLElement) this.previo.focus();
  }
}
