import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { NotificacionesApi } from '../../../core/api/notificaciones.api';
import { funcionDisponible } from '../../../core/config';
import { mensajeDe } from '../../../core/models/api.models';
import { ListaNotificaciones } from '../../../core/models/dominio.models';
import { firstValueFrom } from 'rxjs';

/**
 * campana.controller.js + campana.view.js: campana de notificaciones con panel desplegable.
 * Solo se muestra cuando el backend publica GET /notificaciones; si no, no hace ninguna petición.
 */
@Component({
  selector: 'app-campana',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .panel { position: absolute; right: 0; z-index: 1060; width: min(22rem, calc(100vw - 2rem)); max-height: 70vh; overflow-y: auto; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: .5rem; padding: 1rem; margin-top: .5rem; }
    .contador { position: absolute; top: -.4rem; right: -.4rem; min-width: 1.25rem; padding: 0 .3rem; border-radius: 1rem; background: var(--color-error); color: #fff; border: 2px solid var(--color-superficie); font-size: .75rem; font-weight: 700; line-height: 1.25rem; }
  `,
  template: `
    @if (disponible) {
      <div class="position-relative">
        <button #boton type="button" class="btn btn-outline-secondary pf-btn-icono position-relative" [attr.aria-label]="textoNoLeidas()" title="Notificaciones" [attr.aria-expanded]="abierto()" aria-controls="campana-panel" (click)="alternar()">
          <i class="bi" [class]="noLeidas() > 0 ? 'bi-bell-fill' : 'bi-bell'" aria-hidden="true"></i>
          @if (noLeidas() > 0) {
            <span class="contador" aria-hidden="true">{{ noLeidas() }}</span>
          }
        </button>
        @if (abierto()) {
          <div class="panel" id="campana-panel">
            <h2 class="h6">Notificaciones</h2>
            <p class="small mb-2" role="status" aria-live="polite">{{ estado() }}</p>
            <ul class="list-unstyled mb-0" [attr.aria-busy]="cargando()">
              @for (n of datos().items; track n.id) {
                <li class="border-top py-2" [attr.data-leida]="n.leida ? 'S' : 'N'">
                  <p class="mb-1">
                    <span class="fw-semibold">{{ n.leida ? 'Leída' : 'Nueva' }}:</span>{{ ' ' }}
                    @if (n.titulo) {
                      <strong>{{ n.titulo }}</strong>
                    }
                    {{ n.mensaje }}
                  </p>
                  @if (n.fecha) {
                    <p class="small mb-1">{{ n.fecha | date: 'short' }}</p>
                  }
                  @if (!n.leida) {
                    <button type="button" class="btn btn-outline-secondary btn-sm" (click)="marcar(n.id)">Marcar leída</button>
                  }
                </li>
              } @empty {
                @if (!cargando()) {
                  <li class="py-2">No tienes notificaciones.</li>
                }
              }
            </ul>
          </div>
        }
      </div>
    }
  `,
})
export class Campana {
  private readonly api = inject(NotificacionesApi);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly boton = viewChild<ElementRef<HTMLButtonElement>>('boton');
  private readonly destruido = inject(DestroyRef);

  protected readonly disponible = funcionDisponible('notificaciones');
  protected readonly abierto = signal(false);
  protected readonly cargando = signal(false);
  protected readonly estado = signal('');
  protected readonly datos = signal<ListaNotificaciones>({ items: [], noLeidas: 0 });
  protected readonly noLeidas = () => this.datos().noLeidas;

  /** Momento de la última carga: abrir el panel dentro de un minuto no repite la petición. */
  private cargadaEn = 0;

  constructor() {
    let vivo = true;
    this.destruido.onDestroy(() => (vivo = false));
    this.vivo = () => vivo;
    // Una sola petición al entrar para el contador de no leídas.
    if (this.disponible) void this.cargar();
  }
  private vivo: () => boolean = () => true;

  protected textoNoLeidas(): string {
    const n = this.datos().noLeidas;
    if (!n) return 'Notificaciones: ninguna sin leer';
    return `${n} notificaci${n === 1 ? 'ón' : 'ones'} sin leer`;
  }

  protected async alternar(): Promise<void> {
    const abrir = !this.abierto();
    this.abierto.set(abrir);
    if (abrir && Date.now() - this.cargadaEn > 60_000) await this.cargar();
  }

  private async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      const datos = await firstValueFrom(this.api.listar({ limit: 20 }));
      if (this.vivo()) {
        this.datos.set(datos);
        this.estado.set('');
        this.cargadaEn = Date.now();
      }
    } catch (error) {
      this.estado.set(mensajeDe(error, 'No se pudieron cargar las notificaciones.'));
    } finally {
      this.cargando.set(false);
    }
  }

  protected async marcar(id: string | number | undefined): Promise<void> {
    if (id === undefined) return;
    try {
      await firstValueFrom(this.api.marcarLeida(id));
      this.datos.update((d) => ({
        ...d,
        items: d.items.map((n) => (n.id === id ? { ...n, leida: true } : n)),
        noLeidas: Math.max(0, d.noLeidas - 1),
      }));
      this.estado.set('Notificación marcada como leída.');
      this.boton()?.nativeElement.focus();
    } catch (error) {
      this.estado.set(mensajeDe(error, 'No se pudo marcar la notificación.'));
    }
  }

  @HostListener('keydown.escape')
  protected alEscape(): void {
    if (this.abierto()) {
      this.abierto.set(false);
      this.boton()?.nativeElement.focus();
    }
  }

  @HostListener('document:click', ['$event'])
  protected alClicFuera(evento: Event): void {
    if (this.abierto() && !this.raiz.nativeElement.contains(evento.target as Node)) this.abierto.set(false);
  }
}
