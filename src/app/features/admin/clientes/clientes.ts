import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ClientesApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { DetalleDialogoService } from '../../../shared/detalle-dialogo/detalle-dialogo.service';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { camposCliente, cuerpoCliente, errorCedula, esProtegido, idCliente, nivelCliente, nombrePersona } from './clientes.logic';
import { UltimaPeticion } from '../../../shared/ultima-peticion';

type Fila = Record<string, unknown>;

/** `/admin/clientes` (admin-clientes.controller.js): listar, buscar, crear, editar, historial y activar o desactivar. */
@Component({
  selector: 'app-clientes',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Clientes" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Clientes' }]">
      <p descripcion class="mb-0">Clientes registrados, su nivel y su historial de inscripciones y pedidos.</p>
      @if (puedeEditar()) {
        <button accion type="button" class="btn btn-primary" (click)="nuevo()"><i class="bi bi-person-plus" aria-hidden="true"></i> Nuevo cliente</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-clientes">
      <h2 id="titulo-clientes" class="h5">Clientes registrados</h2>
      <form class="row g-2 align-items-start mb-3" role="search" (submit)="$event.preventDefault(); filtrar()">
        <div class="col-12 col-md-5">
          <label class="form-label" for="buscar-cliente">Buscar</label>
          <input id="buscar-cliente" class="form-control" type="search" maxlength="60" autocomplete="off" placeholder="Ej.: 1712345678 o Pérez" [value]="buscar()" (input)="escribir($any($event.target).value)" aria-describedby="buscar-cliente-ayuda" />
          <div id="buscar-cliente-ayuda" class="form-text">Cédula, nombre o apellido.</div>
        </div>
        <div class="col-8 col-md-3">
          <label class="form-label" for="filtro-cliente-estado">Estado</label>
          <select id="filtro-cliente-estado" class="form-select" (change)="estado.set($any($event.target).value); filtrar()">
            <option value="" [selected]="estado() === ''">Todos</option>
            <option value="A" [selected]="estado() === 'A'">Activos</option>
            <option value="I" [selected]="estado() === 'I'">Inactivos</option>
          </select>
        </div>
        <div class="col-12 col-md-auto d-flex gap-2 pf-accion-campo">
          <button type="submit" class="btn btn-outline-primary">Buscar</button>
          <button type="button" class="btn btn-outline-secondary" (click)="limpiar()">Limpiar</button>
        </div>
      </form>
      <app-tabla-datos [columnas]="columnas()" [filas]="filas()" titulo="Clientes registrados" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No hay clientes" vacioMensaje="Cambia la búsqueda o registra uno con «Nuevo cliente»." (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-c let-col="columna">
          @if (col.clave === 'acciones') { <app-acciones-fila [acciones]="acciones(c)" (hecho)="listar()" /> }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Clientes implements OnInit {
  private readonly api = inject(ClientesApi);
  private readonly permisos = inject(PermisosService);
  private readonly formularios = inject(FormularioDialogoService);
  private readonly detalle = inject(DetalleDialogoService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private espera: ReturnType<typeof setTimeout> | undefined;

  protected readonly limite = 20;
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected readonly buscar = signal('');
  protected readonly estado = signal('');
  protected readonly puedeEditar = computed(() => this.permisos.puede('clientes:editar'));
  // El entrenador no necesita el contacto de los clientes.
  private readonly verContacto = computed(() => this.permisos.puede(['clientes:editar', 'reportes:clientes', 'reportes:todos']));

  protected readonly columnas = computed<ColumnaTabla<Fila>[]>(() => [
    { clave: 'cedula', titulo: 'Cédula', valor: (c) => idCliente(c) },
    { clave: 'nombre', titulo: 'Nombre', valor: (c) => nombrePersona(c) },
    ...(this.verContacto()
      ? [
          { clave: 'telefono', titulo: 'Teléfono', valor: (c: Fila) => String(c['telefono'] || '—') },
          { clave: 'correo', titulo: 'Correo', valor: (c: Fila) => String(c['correo'] || '—') },
        ]
      : []),
    { clave: 'nivel', titulo: 'Nivel', valor: (c) => nivelCliente(c) },
    { clave: 'estado', titulo: 'Estado', valor: (c) => (c['estado'] === 'A' ? 'Activo' : 'Inactivo') },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ]);

  ngOnInit(): void {
    // Llegada desde Entradas con la cédula ya cargada: ?cedula=...
    const cedula = this.ruta.snapshot.queryParamMap.get('cedula');
    if (cedula) this.buscar.set(cedula);
    const estado = this.ruta.snapshot.queryParamMap.get('estado');
    if (estado === 'A' || estado === 'I') this.estado.set(estado);
    this.destroy.onDestroy(() => clearTimeout(this.espera));
    void this.listar();
  }

  private readonly peticiones = new UltimaPeticion();
  protected async listar(): Promise<void> {
    const vigente = this.peticiones.nueva();
    this.cargando.set(true);
    try {
      const p: Record<string, string | number> = { page: this.pagina(), limit: this.limite };
      if (this.buscar().trim()) p['buscar'] = this.buscar().trim();
      if (this.estado()) p['estado'] = this.estado();
      const r = (await firstValueFrom(this.api.listar(p))) as Pagina<Fila> | Fila[] | null;
      if (!vigente()) return;
      this.filas.set(lista<Fila>(r as never));
      this.total.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.filas().length);
      this.error.set('');
    } catch (e) {
      if (!vigente()) return;
      this.error.set(mensajeDe(e, 'No se pudieron cargar los clientes.'));
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
  protected escribir(texto: string): void {
    this.buscar.set(texto);
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.filtrar(), 300);
  }
  protected filtrar(): void {
    clearTimeout(this.espera);
    this.pagina.set(1);
    void this.listar();
  }
  protected limpiar(): void {
    this.buscar.set('');
    this.estado.set('');
    this.filtrar();
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(c: Fila): AccionFila[] {
    const id = idCliente(c);
    const nombre = nombrePersona(c);
    const activo = c['estado'] === 'A';
    const historial: AccionFila = { texto: 'Historial', permiso: 'clientes:leer', etiqueta: `Historial de ${nombre}`, ejecutar: () => this.detalle.ver(`Historial de ${nombre}`, () => firstValueFrom(this.api.historial(id))) };
    if (esProtegido(c)) return [historial];
    return [
      historial,
      {
        texto: 'Editar',
        permiso: 'clientes:editar',
        etiqueta: `Editar ${nombre}`,
        ejecutar: () => this.formularios.formulario({ titulo: `Editar a ${nombre}`, campos: camposCliente(c), alConfirmar: (v) => firstValueFrom(this.api.editar(id, cuerpoCliente(v))), exito: 'Cliente actualizado.' }),
      },
      {
        texto: activo ? 'Desactivar' : 'Activar',
        permiso: 'clientes:editar',
        peligro: activo,
        etiqueta: `${activo ? 'Desactivar' : 'Activar'} a ${nombre}`,
        confirmar: { titulo: activo ? 'Desactivar cliente' : 'Activar cliente', mensaje: `¿${activo ? 'Desactivar' : 'Activar'} a ${nombre}?`, textoConfirmar: activo ? 'Desactivar' : 'Activar', peligro: activo },
        ejecutar: async () => {
          await firstValueFrom(this.api.editar(id, { estado: activo ? 'I' : 'A' }));
          return 'Estado del cliente actualizado.';
        },
      },
    ];
  }

  protected async nuevo(): Promise<void> {
    const m = await this.formularios.formulario({ titulo: 'Nuevo cliente', campos: camposCliente(), validarExtra: errorCedula, alConfirmar: (v) => firstValueFrom(this.api.crear(cuerpoCliente(v))), exito: 'Cliente registrado.' });
    if (m) {
      this.exito.set(m);
      await this.listar();
    }
  }
}
