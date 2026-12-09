import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotasCreditoApi } from '../../core/api/fase2.api';
import { lista, mensajeDe } from '../../core/models/api.models';
import { PagoCobro } from '../../core/models/dominio.models';
import { PermisosService } from '../../core/services/permisos.service';
import { FormularioDialogoService } from '../formulario-dialogo/formulario-dialogo.service';
import { CuentaTransferencia } from '../components/cuenta-transferencia/cuenta-transferencia';
import {
  ErrorPagos,
  EstadoPagos,
  MetodoPagos,
  NotaConSaldo,
  armarPagos,
  centavos,
  cubreNota,
  diferencia,
  montoNotaSugerido,
  restante,
  textoEstado,
  totalDesdeError,
  validar,
  vueltoCentavos,
} from './pagos.logic';

let contador = 0;

/**
 * Componente de pagos reutilizable (pagos.controller.js): ventas, inscripciones y pedidos.
 * Devuelve `[{ metodoPago, monto, referencia?, notaCreditoId? }]` con la misma forma de la referencia.
 * Con `clienteId` ofrece sus notas de crédito con saldo (solo con permiso `facturas:leer`).
 */
@Component({
  selector: 'app-pagos',
  imports: [CurrencyPipe, CuentaTransferencia],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="border rounded p-3 mb-3">
      <legend class="float-none w-auto px-2 fs-6 fw-bold mb-0">Forma de pago</legend>
      <p class="mb-2">Total a cobrar (calculado por el servidor): <strong>{{ total() | currency: 'USD' }}</strong></p>

      @if (notas().length) {
        <div class="border rounded p-2 mb-2">
          <label class="form-label" [for]="id + '-nc'">Nota de crédito</label>
          <select class="form-select" [id]="id + '-nc'" [attr.aria-describedby]="id + '-nc-ayuda'" [value]="notaId()" (change)="elegirNota($any($event.target).value)">
            <option value="">No usar nota de crédito</option>
            @for (n of notas(); track n.id) {
              <option [value]="n.id">{{ n.numComprobante || n.id }} · saldo {{ n.saldo | currency: 'USD' }}</option>
            }
          </select>
          <p class="small mb-0 mt-1" [id]="id + '-nc-ayuda'">El cliente tiene saldo a favor. Se usa hasta el saldo de la nota y el resto se paga en efectivo o transferencia.</p>
          @if (nota()) {
            <div class="mt-2 col-12 col-sm-6">
              <label class="form-label" [for]="id + '-monto-nc'">Monto con la nota <span aria-hidden="true">*</span><span class="visually-hidden">(obligatorio)</span></label>
              <input class="form-control" type="number" step="0.01" min="0.01" inputmode="decimal" [id]="id + '-monto-nc'" [value]="montoNc()" [attr.aria-invalid]="errorDe('nc') ? 'true' : null" [attr.aria-describedby]="errorDe('nc') ? id + '-error-nc' : null" (input)="cambiarNc($any($event.target).value)" />
              @if (errorDe('nc'); as m) {
                <div class="small text-danger fw-semibold" [id]="id + '-error-nc'" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}</div>
              }
            </div>
          }
        </div>
      }

      @if (!sinResto()) {
        @if (opciones().length > 1) {
          <div class="d-flex flex-wrap gap-3 mb-2" role="radiogroup" aria-label="Método de pago">
            @for (o of opciones(); track o[0]) {
              <div class="form-check">
                <input class="form-check-input" type="radio" [name]="id + '-metodo'" [id]="id + '-metodo-' + o[0]" [value]="o[0]" [checked]="metodo() === o[0]" (change)="cambiarMetodo(o[0])" />
                <label class="form-check-label" [for]="id + '-metodo-' + o[0]">{{ o[1] }}</label>
              </div>
            }
          </div>
        }
        <div class="row g-2">
          @if (metodo() !== 'TR') {
            <div class="col-12 col-sm-6">
              <label class="form-label" [for]="id + '-monto-ef'">Monto en efectivo <span aria-hidden="true">*</span><span class="visually-hidden">(obligatorio)</span></label>
              <input class="form-control" type="number" step="0.01" min="0.01" inputmode="decimal" [id]="id + '-monto-ef'" [value]="montoEf()" [readOnly]="metodo() === 'EF'" [attr.aria-invalid]="errorDe('ef') ? 'true' : null" [attr.aria-describedby]="errorDe('ef') ? id + '-error-ef' : null" (input)="cambiarEf($any($event.target).value)" />
              @if (errorDe('ef'); as m) {
                <div class="small text-danger fw-semibold" [id]="id + '-error-ef'" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}</div>
              }
            </div>
            <div class="col-12 col-sm-6">
              <label class="form-label" [for]="id + '-recibido'">Recibido (opcional)</label>
              <input class="form-control" type="number" step="0.01" min="0" inputmode="decimal" [id]="id + '-recibido'" [value]="recibido()" [attr.aria-describedby]="id + '-vuelto'" (input)="recibido.set($any($event.target).value)" />
              <div class="form-text" [id]="id + '-vuelto'" aria-live="polite">
                @if (vuelto() > 0) { Vuelto: <strong class="text-body">{{ vuelto() / 100 | currency: 'USD' }}</strong> } @else { Solo para calcular el vuelto; no se registra. }
              </div>
            </div>
          }
          @if (metodo() !== 'EF') {
            <div class="col-12 col-sm-6">
              <label class="form-label" [for]="id + '-monto-tr'">Monto por transferencia <span aria-hidden="true">*</span><span class="visually-hidden">(obligatorio)</span></label>
              <input class="form-control" type="number" step="0.01" min="0.01" inputmode="decimal" [id]="id + '-monto-tr'" [value]="montoTr()" [readOnly]="metodo() === 'TR'" [attr.aria-invalid]="errorDe('tr') ? 'true' : null" [attr.aria-describedby]="errorDe('tr') ? id + '-error-tr' : null" (input)="cambiarTr($any($event.target).value)" />
              @if (errorDe('tr'); as m) {
                <div class="small text-danger fw-semibold" [id]="id + '-error-tr'" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}</div>
              }
            </div>
            <div class="col-12">
              <div class="mb-2"><app-cuenta-transferencia /></div>
              <label class="form-label" [for]="id + '-referencia'">Referencia de la transferencia <span aria-hidden="true">*</span><span class="visually-hidden">(obligatorio)</span></label>
              <input class="form-control" type="text" maxlength="30" autocomplete="off" [id]="id + '-referencia'" [value]="referencia()" [attr.aria-invalid]="errorDe('ref') ? 'true' : null" [attr.aria-describedby]="id + '-ref-ayuda' + (errorDe('ref') ? ' ' + id + '-error-ref' : '')" (input)="referencia.set($any($event.target).value)" />
              <div class="form-text" [id]="id + '-ref-ayuda'">De 4 a 30 letras, números o guion.</div>
              @if (errorDe('ref'); as m) {
                <div class="small text-danger fw-semibold" [id]="id + '-error-ref'" role="alert"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> {{ m }}</div>
              }
            </div>
          }
        </div>
      }
      <p class="mt-2 mb-0 fw-semibold" aria-live="polite">
        <i class="bi" [class]="estado().tipo === 'exito' ? 'bi-check-circle-fill text-success' : 'bi-info-circle-fill'" aria-hidden="true"></i>
        {{ estado().texto }}
      </p>
    </fieldset>
  `,
})
export class Pagos {
  private readonly notasApi = inject(NotasCreditoApi);
  private readonly permisos = inject(PermisosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly id = `pf-pagos-${++contador}`;

  /** Total a cobrar (lo calcula el servidor). */
  readonly total = input(0);
  /** Cédula del cliente: con ella se cargan sus notas de crédito con saldo. */
  readonly clienteId = input('');
  readonly metodos = input<('EF' | 'TR')[]>(['EF', 'TR']);
  readonly permitirAmbos = input(true);
  /** Dentro del diálogo de formulario: se registra en el servicio para validar y leer los pagos al enviar. */
  readonly registrar = input(false);

  protected readonly metodo = signal<MetodoPagos>('EF');
  protected readonly montoEf = signal('');
  protected readonly montoTr = signal('');
  /** Efectivo entregado por el cliente: solo calcula el vuelto, no se envía al backend. */
  protected readonly recibido = signal('');
  protected readonly vuelto = computed(() => vueltoCentavos(this.recibido(), this.montoEf()));
  protected readonly referencia = signal('');
  protected readonly notas = signal<NotaConSaldo[]>([]);
  protected readonly notaId = signal('');
  protected readonly montoNc = signal('');
  protected readonly error = signal<ErrorPagos | null>(null);

  protected readonly opciones = computed<[MetodoPagos, string][]>(() => {
    const m = this.metodos();
    const res: [MetodoPagos, string][] = [];
    if (m.includes('EF')) res.push(['EF', 'Efectivo']);
    if (m.includes('TR')) res.push(['TR', 'Transferencia']);
    if (this.permitirAmbos() && m.length > 1) res.push(['AM', 'Efectivo y transferencia']);
    return res;
  });
  protected readonly nota = computed(() => this.notas().find((n) => String(n.id) === this.notaId()) ?? null);
  /** Ajuste del servidor: si responde con otro total, se toma ese. */
  private readonly totalServidor = signal<number | null>(null);
  protected readonly totalReal = computed(() => this.totalServidor() ?? this.total());
  protected readonly estadoActual = computed<EstadoPagos>(() => ({
    total: this.totalReal(),
    metodo: this.metodo(),
    montoEf: this.montoEf(),
    montoTr: this.montoTr(),
    referencia: this.referencia(),
    nota: this.nota(),
    montoNc: this.montoNc(),
  }));
  protected readonly sinResto = computed(() => cubreNota(this.estadoActual()));
  protected readonly estado = computed(() => textoEstado(diferencia(this.estadoActual())));

  private clienteCargado: string | null = null;

  constructor() {
    const dialogos = inject(FormularioDialogoService);
    const destruccion = inject(DestroyRef);
    effect(() => {
      if (!this.registrar()) return;
      dialogos.pagosRef.set(this);
      destruccion.onDestroy(() => {
        if (dialogos.pagosRef() === this) dialogos.pagosRef.set(null);
      });
    });
    // Cuando cambia el total que manda la pantalla, se reajustan los montos y las notas.
    effect(() => {
      this.total();
      untracked(() => {
        this.totalServidor.set(null);
        this.error.set(null);
        if (this.nota()) this.sugerirNota();
        this.aplicarMetodo(true);
      });
    });
    effect(() => {
      const cedula = this.clienteId().trim();
      untracked(() => void this.cargarNotas(cedula));
    });
    effect(() => {
      const m = this.opciones();
      untracked(() => {
        if (!m.some((o) => o[0] === this.metodo()) && m.length) {
          this.metodo.set(m[0][0]);
          this.aplicarMetodo(true);
        }
      });
    });
  }

  protected errorDe(campo: ErrorPagos['campo']): string {
    const e = this.error();
    return e?.campo === campo ? e.mensaje : '';
  }

  private async cargarNotas(cedula: string): Promise<void> {
    if (!this.permisos.puede('facturas:leer')) return;
    if (cedula === this.clienteCargado) return;
    this.clienteCargado = cedula;
    let encontradas: NotaConSaldo[] = [];
    if (/^\d{10}$/.test(cedula)) {
      try {
        const r = await firstValueFrom(this.notasApi.delCliente(cedula, 'S'));
        encontradas = lista<NotaConSaldo>(r as never).filter((n) => n.estado === 'E' && Number(n.saldo) > 0);
      } catch (e) {
        // Sin notas: se paga con efectivo o transferencia y el motivo queda en consola.
        console.warn('No se pudieron cargar las notas de crédito:', mensajeDe(e));
      }
    }
    if (cedula !== this.clienteCargado) return;
    this.notas.set(encontradas);
    if (!encontradas.some((n) => String(n.id) === this.notaId())) this.elegirNota('');
  }

  protected elegirNota(id: string): void {
    this.notaId.set(id);
    if (this.nota()) this.sugerirNota();
    else this.montoNc.set('');
    this.error.set(null);
    this.aplicarMetodo(true);
  }

  private sugerirNota(): void {
    const n = this.nota();
    if (n) this.montoNc.set(montoNotaSugerido(n, this.totalReal()));
  }

  protected cambiarMetodo(m: MetodoPagos): void {
    this.metodo.set(m);
    this.error.set(null);
    this.aplicarMetodo(true);
  }

  /** Con un solo método el monto es lo que falta (total menos la nota); con ambos se reparte a mano. */
  private aplicarMetodo(limpiarAmbos: boolean): void {
    const resto = (restante(this.estadoActual()) / 100).toFixed(2);
    const m = this.metodo();
    if (m === 'EF') {
      this.montoEf.set(resto);
      this.montoTr.set('');
    }
    if (m === 'TR') {
      this.montoTr.set(resto);
      this.montoEf.set('');
    }
    if (m === 'AM' && limpiarAmbos) {
      this.montoEf.set('');
      this.montoTr.set('');
    }
  }

  protected cambiarNc(v: string): void {
    this.montoNc.set(v);
    this.aplicarMetodo(false);
  }
  protected cambiarEf(v: string): void {
    this.montoEf.set(v);
  }
  protected cambiarTr(v: string): void {
    this.montoTr.set(v);
  }

  /** Cobro cuadrado: la suma de lo pagado es exactamente el total. */
  cuadra(): boolean {
    return diferencia(this.estadoActual()) === 0;
  }

  /** Valida y deja el error junto a su campo, con el foco en él. Devuelve el texto del error o null. */
  validar(): string | null {
    const e = validar(this.estadoActual());
    this.error.set(e);
    if (e) {
      const sufijo = { nc: 'monto-nc', ef: 'monto-ef', tr: 'monto-tr', ref: 'referencia' }[e.campo];
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`#${this.id}-${sufijo}`)?.focus());
    }
    return e?.mensaje ?? null;
  }

  obtener(): PagoCobro[] {
    return armarPagos(this.estadoActual());
  }

  /**
   * Si el servidor responde «El pago debe ser exactamente el total: X», toma ese total.
   * Devuelve el aviso para mostrar en el diálogo, o null si el error era otro.
   */
  ajustarDesdeError(mensaje: string | undefined): string | null {
    const nuevo = totalDesdeError(mensaje);
    if (nuevo === null) return null;
    this.totalServidor.set(nuevo);
    this.error.set(null);
    if (this.nota()) this.sugerirNota();
    this.aplicarMetodo(true);
    return `El servidor indica que el total es $${(centavos(nuevo) / 100).toFixed(2)}. Se actualizó el cobro: revisa los montos y confirma de nuevo.`;
  }
}
