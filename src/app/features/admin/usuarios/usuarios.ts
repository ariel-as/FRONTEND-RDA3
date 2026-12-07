import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminApi } from '../../../core/api/admin.api';
import { UsuariosApi } from '../../../core/api/fase2.api';
import { Pagina, lista, mensajeDe } from '../../../core/models/api.models';
import { PermisosService } from '../../../core/services/permisos.service';
import { SesionService } from '../../../core/services/sesion.service';
import { AccionFila, AccionesFila } from '../../../shared/acciones-fila/acciones-fila';
import { Mensaje } from '../../../shared/components/mensaje/mensaje';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { ColumnaTabla, TablaDatos } from '../../../shared/components/tabla-datos/tabla-datos';
import { fechaLocal } from '../../../shared/etiquetas';
import { FormularioDialogoService } from '../../../shared/formulario-dialogo/formulario-dialogo.service';
import { NOMBRE_ROL, PATRON_CONTRASENA, PERMITE, ROLES, errorNuevoUsuario, errorRoles, estadoSiguiente, rolesTexto } from './usuarios.logic';

type Fila = Record<string, unknown>;
const nombre = (x: unknown): string => String(typeof x === 'object' && x ? ((x as Fila)['nombre'] ?? '') : (x ?? ''));

/** `/admin/usuarios` (admin-usuarios.controller.js): cuentas del personal, roles y estado. */
@Component({
  selector: 'app-usuarios',
  imports: [PageHeader, Mensaje, TablaDatos, AccionesFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header titulo="Usuarios" [migas]="[{ texto: 'Panel', ruta: '/admin' }, { texto: 'Usuarios' }]">
      <p descripcion class="mb-0">Cuentas del personal: correo de ingreso, roles y estado.</p>
      @if (puedeGestionar()) {
        <button accion type="button" class="btn btn-primary" (click)="nuevo()"><i class="bi bi-person-plus" aria-hidden="true"></i> Nueva cuenta</button>
      }
    </app-page-header>
    <app-mensaje tipo="error" [texto]="error()" />
    <app-mensaje tipo="exito" [texto]="exito()" />
    <section class="card card-body mb-4" aria-labelledby="titulo-usuarios">
      <h2 id="titulo-usuarios" class="h5">Cuentas del personal</h2>
      <app-tabla-datos [columnas]="columnas" [filas]="filas()" titulo="Cuentas del personal" [cargando]="cargando()" [buscable]="false" [servidor]="true" [totalServidor]="total()" [paginaServidor]="pagina()" [tamPagina]="limite" vacioTitulo="No hay cuentas" vacioMensaje="Crea la primera con «Nueva cuenta»." (paginaCambio)="irAPagina($event)">
        <ng-template #celda let-u let-c="columna">
          @switch (c.clave) {
            @case ('roles') {
              @if (u.roles?.length) { {{ roles(u.roles) }} } @else { <span class="text-danger fw-semibold"><i class="bi bi-exclamation-circle-fill" aria-hidden="true"></i> Sin roles</span> }
            }
            @case ('acciones') { <app-acciones-fila [acciones]="acciones(u)" (hecho)="listar()" /> }
          }
        </ng-template>
      </app-tabla-datos>
    </section>
  `,
})
export class Usuarios implements OnInit {
  private readonly api = inject(UsuariosApi);
  private readonly admin = inject(AdminApi);
  private readonly permisos = inject(PermisosService);
  private readonly sesion = inject(SesionService);
  private readonly formularios = inject(FormularioDialogoService);

  protected readonly limite = 20;
  protected readonly puedeGestionar = computed(() => this.permisos.puede('usuarios:gestionar'));
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly filas = signal<Fila[]>([]);
  protected readonly cargando = signal(false);
  protected readonly pagina = signal(1);
  protected readonly total = signal(0);
  protected roles = rolesTexto;

  protected readonly columnas: ColumnaTabla<Fila>[] = [
    { clave: 'login', titulo: 'Correo', valor: (u) => String(u['login'] ?? '') },
    { clave: 'empleado', titulo: 'Empleado', valor: (u) => nombre(u['empleado']) || nombre(u['cliente']) },
    { clave: 'roles', titulo: 'Roles', plantilla: true },
    { clave: 'ultimoAcceso', titulo: 'Último acceso', valor: (u) => fechaLocal(u['ultimoAcceso']) },
    { clave: 'estado', titulo: 'Estado', valor: (u) => (u['estado'] === 'A' ? 'Activa' : 'Inactiva') },
    { clave: 'acciones', titulo: 'Acciones', plantilla: true },
  ];

  ngOnInit(): void {
    void this.listar();
  }

  protected async listar(): Promise<void> {
    this.cargando.set(true);
    try {
      const r = (await firstValueFrom(this.api.listar({ page: this.pagina(), limit: this.limite }))) as Pagina<Fila> | Fila[] | null;
      this.filas.set(lista<Fila>(r as never));
      this.total.set((!Array.isArray(r) ? r?.pagination?.total : undefined) ?? this.filas().length);
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar las cuentas.'));
    } finally {
      this.cargando.set(false);
    }
  }
  protected irAPagina(p: number): void {
    this.pagina.set(p);
    void this.listar();
  }

  protected acciones(u: Fila): AccionFila[] {
    const login = String(u['login']);
    const id = String(u['id']);
    const activa = u['estado'] === 'A';
    const yo = String(this.sesion.usuario()?.id ?? '') === id;
    return [
      {
        texto: 'Editar correo',
        permiso: 'usuarios:gestionar',
        etiqueta: `Editar correo de ${login}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Editar correo de ${login}`,
            campos: [{ nombre: 'correo', etiqueta: 'Correo (login)', tipo: 'email', valor: login, requerido: true, maxlength: 120 }],
            alConfirmar: (v) => firstValueFrom(this.api.editar(id, { correo: String(v['correo']) })),
            exito: 'Correo actualizado.',
          }),
      },
      {
        texto: 'Restablecer contraseña',
        permiso: 'usuarios:gestionar',
        etiqueta: `Restablecer contraseña de ${login}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Restablecer contraseña de ${login}`,
            mensaje: 'La persona deberá usar la nueva contraseña en su próximo ingreso.',
            campos: [{ nombre: 'contrasena', etiqueta: 'Nueva contraseña', tipo: 'password', requerido: true, maxlength: 72, patron: PATRON_CONTRASENA, mensajePatron: 'Entre 8 y 72 caracteres, con letras y números.', ayuda: 'Entre 8 y 72 caracteres, con letras y números.' }],
            alConfirmar: (v) => firstValueFrom(this.api.editar(id, { contrasena: String(v['contrasena']) })),
            exito: 'Contraseña restablecida.',
          }),
      },
      {
        texto: 'Roles',
        permiso: 'usuarios:gestionar',
        etiqueta: `Roles de ${login}`,
        ejecutar: () =>
          this.formularios.formulario({
            titulo: `Roles de ${login}`,
            mensaje: `Marca los roles activos; debe quedar al menos uno. ${ROLES.map(([c]) => `${NOMBRE_ROL[c]}: ${PERMITE[c]}`).join(' ')}`,
            campos: [{ nombre: 'roles', etiqueta: 'Roles activos', tipo: 'checkboxes', opciones: ROLES.map(([valor, texto]) => ({ valor, texto })), valor: ((u['roles'] as string[] | undefined) ?? []).slice() }],
            validarExtra: (v) => errorRoles((v['roles'] as string[]) ?? [], yo),
            alConfirmar: (v) => firstValueFrom(this.api.roles(id, (v['roles'] as string[]) ?? [])),
            exito: 'Roles actualizados.',
          }),
      },
      {
        texto: activa ? 'Desactivar' : 'Activar',
        permiso: 'usuarios:gestionar',
        peligro: activa,
        etiqueta: `${activa ? 'Desactivar' : 'Activar'} ${login}`,
        confirmar: { titulo: activa ? 'Desactivar cuenta' : 'Activar cuenta', mensaje: `¿${activa ? 'Desactivar' : 'Activar'} la cuenta ${login}?`, textoConfirmar: activa ? 'Desactivar' : 'Activar', peligro: activa },
        ejecutar: async () => {
          await firstValueFrom(this.admin.estadoUsuario(id, { estado: estadoSiguiente(u['estado']) }));
          return 'Estado de la cuenta actualizado.';
        },
      },
    ];
  }

  protected async nuevo(): Promise<void> {
    let empleados: { valor: string; texto: string }[];
    try {
      empleados = lista<Fila>((await firstValueFrom(this.admin.tablaFilas('empleado', { limit: 100, estado: 'A' }))) as never).map((e) => ({ valor: String(e['id']), texto: `${e['nombre'] ?? ''} ${e['apellido'] ?? ''}`.trim() || String(e['id']) }));
    } catch (e) {
      this.error.set(mensajeDe(e, 'No se pudieron cargar los empleados.'));
      return;
    }
    const m = await this.formularios.formulario({
      titulo: 'Nueva cuenta del personal',
      campos: [
        { nombre: 'login', etiqueta: 'Correo (login)', tipo: 'email', requerido: true, maxlength: 120 },
        { nombre: 'empleadoId', etiqueta: 'Empleado', tipo: 'select', requerido: true, buscable: true, opciones: empleados },
        { nombre: 'contrasena', etiqueta: 'Contraseña', tipo: 'password', requerido: true, maxlength: 72, patron: PATRON_CONTRASENA, mensajePatron: 'Entre 8 y 72 caracteres, con letras y números.', ayuda: 'Entre 8 y 72 caracteres, con letras y números.' },
        { nombre: 'confirmacion', etiqueta: 'Repite la contraseña', tipo: 'password', requerido: true, maxlength: 72 },
        { nombre: 'roles', etiqueta: 'Roles', tipo: 'checkboxes', requerido: true, opciones: ROLES.map(([valor, texto]) => ({ valor, texto })) },
      ],
      validarExtra: (v) => errorNuevoUsuario(v),
      alConfirmar: (v) => firstValueFrom(this.admin.crearUsuario({ login: String(v['login']), contrasena: String(v['contrasena']), empleadoId: String(v['empleadoId']), roles: v['roles'] as string[] })),
      exito: 'Cuenta del personal creada.',
    });
    if (m) {
      this.exito.set(m);
      await this.listar();
    }
  }
}
