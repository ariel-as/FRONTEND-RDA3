import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NotificacionesApi } from '../../../core/api/notificaciones.api';
import { Notificacion } from '../../../core/models/dominio.models';
import { mensajeDe } from '../../../core/models/api.models';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';

export const textoNoLeidas = (n: number): string => (n === 1 ? 'Tienes 1 notificación nueva.' : n > 1 ? `Tienes ${n} notificaciones nuevas.` : 'No tienes notificaciones nuevas.');

/** `/admin/notificaciones` (admin-notificaciones.controller.js): lista y «Marcar leída». */
@Component({
  selector: 'app-notificaciones',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Notificaciones" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Notificaciones' }]">
      <p descripcion class="mb-0" role="status" aria-live="polite">{{ resumen() }}</p>
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-notificaciones">
      <h2 id="titulo-notificaciones" class="h5">Tus notificaciones</h2>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Notificaciones" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No tienes notificaciones" vacioMensaje="Aquí verás avisos de vencimientos, pedidos listos y stock." (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-n let-c="columna">
          @if (c.clave === 'acciones') { <app-acciones-fila [acciones]="acciones(n)" (hecho)="listar()" /> }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Notificaciones implements OnInit {
  private readonly api = inject(NotificacionesApi);

  protected readonly limite = 20;
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Notificacion[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly resumen = signal('');

  protected readonly columnas: ColumnaTabla<Notificacion>[] = [
    { clave: 'titulo', titulo: 'Tipo', valor: (n) => n.titulo },
    { clave: 'mensaje', titulo: 'Mensaje', valor: (n) => n.mensaje },
    { clave: 'fecha', titulo: 'Fecha', valor: (n) => fechaLocal(n.fecha) },
    { clave: 'estado', titulo: 'Estado', valor: (n) => (n.leida ? 'Leída' : 'Nueva') },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.listar();
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const r = await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite }));
      this.filas.set(r.items);
      this.resumen.set(textoNoLeidas(r.noLeidas));
      this.total.set((r.pagination as { total?: number } | undefined)?.total ?? r.items.length);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las notificaciones.'));
    } finally {
      this.cargando.set(false);
    }
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(n: Notificacion): AccionFila[] {
    if (n.leida || n.id === undefined) return [];
    return [
      {
        texto: 'Marcar leída',
        etiqueta: `Marcar leída: ${n.titulo || n.mensaje}`,
        ejecutar: async () => {
          await firstValueFrom(this.api.marcarLeida(n.id as string | number));
          return 'Notificación marcada como leída.';
        },
      },
    ];
  }
}
