import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MensajesApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { InsigniaEstado } from '../../../shared/components/insignia-estado/insignia-estado';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { ESTADOS_MENSAJE, correoRespuesta, enlaceContacto, puedeResponderse } from './mensajes.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;

/** `/admin/mensajes` (admin-mensajes.controller.js): mensajes de contacto y «Marcar respondido». */
@Component({
  selector: 'app-mensajes',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila, InsigniaEstado],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Mensajes de contacto" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Mensajes de contacto' }]" />
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-mensajes">
      <h2 id="titulo-mensajes" class="h5">Mensajes</h2>
      <form class="row g-2 align-items-start mb-3" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-12 col-md-4">
          <label class="form-label" for="mensajes-estado">Estado</label>
          <select id="mensajes-estado" class="form-select" [value]="estado()" (change)="estado.set($any($event.target).value); filtrar()">
            <option value="" [selected]="estado() === ''">Todos</option>
            @for (e of estados; track e[0]) { <option [value]="e[0]" [selected]="estado() === e[0]">{{ e[1] }}</option> }
          </select>
        </div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="button" class="btn btn-outline-secondary" (click)="estado.set(''); filtrar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Mensajes de contacto" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No hay mensajes" vacioMensaje="Cuando alguien escriba desde la web, aparecerá aquí." (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-m let-c="columna">
          @switch (c.clave) {
            @case ('correo') {
              @if (enlace('mailto', m.correo)) { <a [href]="enlace('mailto', m.correo)">{{ m.correo }}</a> }
            }
            @case ('telefono') {
              @if (enlace('tel', m.telefono)) { <a [href]="enlace('tel', m.telefono)">{{ m.telefono }}</a> }
            }
            @case ('estado') { <app-insignia-estado tipo="mensaje" [codigo]="m.estado" /> }
            @case ('acciones') { <app-acciones-fila [acciones]="acciones(m)" (hecho)="listar()" /> }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Mensajes implements OnInit {
  private readonly api = inject(MensajesApi);

  protected readonly limite = 20;
  protected readonly estados = Object.entries(ESTADOS_MENSAJE);
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly estado = signal('');
  protected enlace = enlaceContacto;

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'nombre', titulo: 'Nombre', valor: (m) => String(m['nombre'] ?? '') },
    { clave: 'correo', titulo: 'Correo', plantilla: true },
    { clave: 'telefono', titulo: 'Teléfono', plantilla: true },
    { clave: 'mensaje', titulo: 'Mensaje', valor: (m) => String(m['mensaje'] ?? '') },
    { clave: 'fecha', titulo: 'Fecha', valor: (m) => fechaLocal(m['fecha']) },
    { clave: 'estado', titulo: 'Estado', plantilla: true },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.listar();
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite, ...(this.estado() ? { estado: this.estado() } : {}) }))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.filas.set(lista<Fila>(r as never));
      this.total.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.filas().length);
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar los mensajes.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
  protected filtrar(): void {
    this.pagina.set(1);
    void this.listar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(m: Fila): AccionFila[] {
    const nombre = String(m['nombre'] ?? '');
    const correo = correoRespuesta(m);
    const porCorreo: AccionFila[] = correo
      ? [{ texto: 'Responder por correo', etiqueta: `Responder por correo a ${nombre}`, ejecutar: () => void window.location.assign(correo) }]
      : [];
    if (!puedeResponderse(m)) return porCorreo;
    return [
      ...porCorreo,
      {
        texto: 'Marcar respondido',
        permiso: 'mensajes:gestionar',
        etiqueta: `Marcar respondido el mensaje de ${nombre}`,
        confirmar: { titulo: 'Marcar respondido', mensaje: `¿Ya respondiste a ${nombre}?`, textoConfirmar: 'Marcar respondido' },
        ejecutar: async () => {
          await firstValueFrom(this.api.respondido(String(m['id'])));
          this.exito.set('Mensaje marcado como respondido.');
          return 'Mensaje marcado como respondido.';
        },
      },
    ];
  }
}
