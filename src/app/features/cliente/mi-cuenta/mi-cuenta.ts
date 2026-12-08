import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { NotificacionesApi } from '../../../core/api/notificaciones.api';
import { RutinasApi } from '../../../core/api/fase2.api';
import { esApiError, mensajeDe } from '../../../core/models/api.models';
import { ListaNotificaciones, Registro } from '../../../core/models/dominio.models';
import { fechaCorta } from '../../../core/models/presentacion';
import { MensajesService } from '../../../core/services/mensajes.service';
import { PedidoService } from '../../../core/services/pedido.service';
import { Usuario } from '../../../core/models/sesion.models';
import { SesionService } from '../../../core/services/sesion.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { AvisoPersonal } from '../aviso-personal';
import { TarjetaInscripcion } from '../tarjeta-inscripcion';

const ORDEN_DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const sinTildes = (t: unknown): string => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NOMBRES_DIA: Record<string, string> = { lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves', viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo' };
const nombreDia = (v: unknown): string => NOMBRES_DIA[sinTildes(v)] ?? (String(v ?? 'Día').trim() || 'Día');

export interface DiaRutina {
  dia: string;
  detalle: string;
}

/** Días de la rutina: los que envía la API o, si no, los que salen del texto "Lunes: …". */
export function diasDeRutina(r: Registro | null): DiaRutina[] {
  const entregados = ([] as Registro[]).concat((r?.['dias'] ?? r?.['rutinaDias'] ?? r?.['detallesPorDia'] ?? []) as Registro[]);
  let dias: DiaRutina[];
  if (entregados.length) {
    dias = entregados
      .map((d) => ({ dia: nombreDia(d['dia'] || d['nombre'] || d['diaSemana'] || d['fecha']), detalle: String(d['detalle'] || d['descripcion'] || d['ejercicios'] || '').trim() }))
      .filter((d) => d.detalle);
  } else {
    const grupos: { dia: string; lineas: string[] }[] = [];
    String(r?.['detalle'] ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((linea) => {
      const m = linea.match(/^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s*:\s*(.*)$/i);
      if (m) {
        grupos.push({ dia: nombreDia(m[1]), lineas: [m[2].trim()].filter(Boolean) });
        return;
      }
      if (!grupos.length) grupos.push({ dia: 'Día', lineas: [] });
      grupos[grupos.length - 1].lineas.push(linea.replace(/^[-•]\s*/, ''));
    });
    dias = grupos.map((g) => ({ dia: g.dia, detalle: g.lineas.join('\n') })).filter((g) => g.detalle);
  }
  return dias.sort((a, b) => ORDEN_DIAS.indexOf(sinTildes(a.dia)) - ORDEN_DIAS.indexOf(sinTildes(b.dia)));
}

/** Datos del perfil: `/auth/me` puede traer el correo solo como `login` y la cédula solo como `clienteId`. */
export function datosPerfil(u: Usuario | null | undefined): { correo: string; telefono: string; cedula: string } {
  const texto = (...v: unknown[]): string => String(v.find((x) => typeof x === 'string' && x.trim()) ?? '-');
  return { correo: texto(u?.correo, u?.login), telefono: texto(u?.telefono), cedula: texto(u?.cedula, u?.['clienteId']) };
}

/** `/cliente/mi-cuenta`: perfil, planes, rutina asignada y notificaciones (iniciarMiCuenta). */
@Component({
  selector: 'app-mi-cuenta',
  imports: [RouterLink, PageHeader, EstadoVacio, TarjetaInscripcion, AvisoPersonal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `pre { white-space: pre-line; font: inherit; }`,
  template: `
    <app-page-header titulo="Mi cuenta" [migas]="[{ texto: 'Inicio', ruta: '/' }, { texto: 'Mi cuenta' }]" />
    @if (sesion.esPersonal()) {
      <app-aviso-personal />
    } @else {
      <section class="mb-5 no-imprimir-rutina" aria-labelledby="titulo-mi-perfil">
        <h2 id="titulo-mi-perfil" class="h4">Mi perfil</h2>
        <dl class="row card card-body mb-0 mx-0">
          <dt class="col-sm-3">Nombre</dt><dd class="col-sm-9">{{ nombre() }}</dd>
          <dt class="col-sm-3">Correo</dt><dd class="col-sm-9">{{ perfil().correo }}</dd>
          <dt class="col-sm-3">Teléfono</dt><dd class="col-sm-9">{{ perfil().telefono }}</dd>
          <dt class="col-sm-3">Cédula</dt><dd class="col-sm-9 mb-0">{{ perfil().cedula }}</dd>
        </dl>
      </section>

      <section class="mb-5 no-imprimir-rutina" aria-labelledby="titulo-mis-inscripciones" [attr.aria-busy]="cargandoPlanes()">
        <h2 id="titulo-mis-inscripciones" class="h4">Mis inscripciones</h2>
        <p class="small text-body-secondary">Fecha de fin y total de ingresos de cada plan. Los acompañantes de un plan grupal se registran en recepción.</p>
        @if (cargandoPlanes()) {
          <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-4"></span><span class="visually-hidden">Cargando tus planes…</span></p>
        } @else if (errorPlanes().texto) {
          <p class="alert" [class]="errorPlanes().info ? 'alert-info' : 'alert-danger'" role="alert">{{ errorPlanes().texto }}</p>
        } @else if (!planes().length) {
          <app-estado-vacio titulo="No tienes planes registrados." mensaje="Elige un plan y contrátalo en tres pasos." icono="card-checklist">
            <a routerLink="/" fragment="planes" class="btn btn-primary">Ver planes</a>
          </app-estado-vacio>
        } @else {
          <div class="row g-3">
            @for (p of planes(); track $index) {
              <div class="col-12 col-md-6"><app-tarjeta-inscripcion [ins]="p" /></div>
            }
          </div>
        }
      </section>

      <section class="mb-5" aria-labelledby="titulo-mi-rutina" [attr.aria-busy]="cargandoRutina()">
        <h2 id="titulo-mi-rutina" class="h4 no-imprimir-rutina">Mi rutina y mi semana</h2>
        @if (cargandoRutina()) {
          <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-4"></span><span class="visually-hidden">Cargando tu rutina…</span></p>
        } @else if (rutina(); as r) {
          <article class="card card-body">
            <h3 class="h5">{{ r['objetivo'] || 'Rutina' }}</h3>
            <p class="small">Nivel: {{ r['nivel'] || r['nivelId'] || '-' }} · Del {{ fecha(r['fechaInicio']) }} al {{ fecha(r['fechaFin']) }}{{ entrenadorDe(r) }}</p>
            @if (dias().length) {
              <h4 class="h6 text-uppercase">Mi semana</h4>
              <div class="row g-3">
                @for (d of dias(); track $index) {
                  <section class="col-12 col-md-6" [attr.aria-labelledby]="'rutina-dia-' + $index">
                    <div class="border rounded p-3 h-100"><h5 class="h6" [id]="'rutina-dia-' + $index">{{ d.dia }}</h5><pre class="small mb-0">{{ d.detalle }}</pre></div>
                  </section>
                }
              </div>
            } @else {
              <pre class="small mb-0">{{ r['detalle'] }}</pre>
            }
          </article>
          <button type="button" class="btn btn-outline-secondary mt-3 no-imprimir-rutina" (click)="imprimir()"><i class="bi bi-printer" aria-hidden="true"></i> Imprimir / Guardar PDF</button>
        } @else {
          <p class="alert" [class]="errorRutina() ? 'alert-danger' : 'alert-secondary'" [attr.role]="errorRutina() ? 'alert' : 'status'">{{ errorRutina() || 'Todavía no tienes una rutina vigente. Pídela a tu entrenador si tu plan la incluye.' }}</p>
        }
      </section>

      <section class="mb-5 no-imprimir-rutina" aria-labelledby="titulo-mis-notificaciones" [attr.aria-busy]="cargandoNotificaciones()">
        <h2 id="titulo-mis-notificaciones" class="h4">Mis notificaciones</h2>
        <p class="small" aria-live="polite">{{ textoNoLeidas() }}</p>
        @if (errorNotificaciones()) {
          <p class="alert alert-danger" role="alert">{{ errorNotificaciones() }}</p>
        } @else if (!cargandoNotificaciones() && !notificaciones().items.length) {
          <app-estado-vacio titulo="No tienes notificaciones." icono="bell-slash" />
        } @else {
          <div class="d-grid gap-2">
            @for (n of notificaciones().items; track n.id) {
              <article class="card card-body py-2">
                <p class="mb-0"><strong><i class="bi" [class]="n.leida ? 'bi-envelope-open' : 'bi-envelope-fill'" aria-hidden="true"></i> {{ n.leida ? 'Leída' : 'Nueva' }}: {{ n.titulo }}</strong></p>
                <p class="small mb-0">{{ n.mensaje }}</p>
                @if (n.fecha) {
                  <p class="small text-body-secondary mb-0">{{ fechaHora(n.fecha) }}</p>
                }
                @if (!n.leida) {
                  <button type="button" class="btn btn-outline-secondary btn-sm align-self-start mt-2" (click)="marcarLeida(n.id)">Marcar leída</button>
                }
              </article>
            }
          </div>
        }
      </section>
      <p class="no-imprimir-rutina"><a routerLink="/cliente/mis-pedidos">Ver mis pedidos de la tienda</a></p>
    }
  `,
})
export class MiCuenta implements OnInit {
  protected readonly sesion = inject(SesionService);
  private readonly pedidos = inject(PedidoService);
  private readonly rutinas = inject(RutinasApi);
  private readonly notifApi = inject(NotificacionesApi);
  private readonly mensajes = inject(MensajesService);

  protected readonly fecha = fechaCorta;
  protected readonly planes = signal<Registro[]>([]);
  protected readonly cargandoPlanes = signal(true);
  protected readonly errorPlanes = signal<{ texto: string; info: boolean }>({ texto: '', info: false });
  protected readonly rutina = signal<Registro | null>(null);
  protected readonly cargandoRutina = signal(true);
  protected readonly errorRutina = signal('');
  protected readonly notificaciones = signal<ListaNotificaciones>({ items: [], noLeidas: 0 });
  protected readonly cargandoNotificaciones = signal(true);
  protected readonly errorNotificaciones = signal('');
  protected readonly dias = computed(() => diasDeRutina(this.rutina()));
  protected readonly perfil = computed(() => datosPerfil(this.sesion.usuario()));
  protected readonly nombre = computed(() => [this.sesion.usuario()?.nombre, this.sesion.usuario()?.apellido].filter(Boolean).join(' ') || this.sesion.usuario()?.login || '-');
  protected readonly textoNoLeidas = computed(() => {
    const n = this.notificaciones().noLeidas;
    return n ? `${n} notificaci${n === 1 ? 'ón' : 'ones'} sin leer` : 'No tienes notificaciones sin leer.';
  });

  async ngOnInit(): Promise<void> {
    if (this.sesion.esPersonal()) return;
    // El perfil se refresca sin bloquear el resto; si falla se muestran los datos guardados.
    this.sesion.refrescarPerfil().catch((e) => console.warn('No se pudo refrescar el perfil:', e));
    await Promise.all([this.cargarPlanes(), this.cargarRutina(), this.cargarNotificaciones()]);
  }

  private async cargarPlanes(): Promise<void> {
    try {
      const res = (await this.pedidos.misInscripciones()) as Registro[] | { data?: Registro[]; inscripciones?: Registro[] };
      this.planes.set(Array.isArray(res) ? res : (res?.data ?? res?.inscripciones ?? []));
    } catch (e) {
      this.errorPlanes.set(textoDeCarga(e, 'No se pudieron cargar los planes.'));
    } finally {
      this.cargandoPlanes.set(false);
    }
  }

  private async cargarRutina(): Promise<void> {
    try {
      const r = (await firstValueFrom(this.rutinas.miRutina())) as Registro | { data?: Registro };
      this.rutina.set(((r as { data?: Registro })?.data ?? r) as Registro);
    } catch (e) {
      this.rutina.set(null);
      this.errorRutina.set(esApiError(e) && e.status === 404 ? '' : mensajeDe(e, 'No se pudo cargar tu rutina.'));
    } finally {
      this.cargandoRutina.set(false);
    }
  }

  private async cargarNotificaciones(): Promise<void> {
    try {
      this.notificaciones.set(await firstValueFrom(this.notifApi.listar({ limit: 20 })));
      this.errorNotificaciones.set('');
    } catch (e) {
      this.errorNotificaciones.set(textoDeCarga(e, 'No se pudieron cargar las notificaciones.').texto);
    } finally {
      this.cargandoNotificaciones.set(false);
    }
  }

  protected async marcarLeida(id: string | number | undefined): Promise<void> {
    if (id === undefined) return;
    try {
      await firstValueFrom(this.notifApi.marcarLeida(id));
      this.mensajes.exito('Notificación marcada como leída.');
      await this.cargarNotificaciones();
    } catch (e) {
      this.mensajes.error(mensajeDe(e, 'No se pudo marcar la notificación.'));
    }
  }

  protected entrenadorDe(r: Registro): string {
    const e = r['entrenador'] ?? r['empleado'];
    const nombre = typeof e === 'object' && e ? String((e as Registro)['nombre'] ?? '') : String(e ?? '');
    return nombre ? ` · Entrenador: ${nombre}` : '';
  }
  protected fechaHora(f: string): string {
    return new Date(f).toLocaleString('es-EC');
  }

  /** Imprime solo la rutina: `body.imprimiendo-rutina` oculta el resto (ver _base.scss). */
  protected imprimir(): void {
    document.body.classList.add('imprimiendo-rutina');
    window.addEventListener('afterprint', () => document.body.classList.remove('imprimiendo-rutina'), { once: true });
    window.print();
  }
}

/** Cuenta sin ficha de cliente: se explica qué hacer en lugar de mostrar el error del servidor. */
export function textoDeCarga(e: unknown, porDefecto: string): { texto: string; info: boolean } {
  if (esApiError(e) && e.status === 403 && /vinculada/i.test(e.mensaje || '')) return { texto: 'Acércate a recepción para vincular tu cuenta con tu ficha de cliente.', info: true };
  return { texto: mensajeDe(e, porDefecto), info: false };
}
