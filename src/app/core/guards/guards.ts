import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { MensajesService } from '../services/mensajes.service';
import { PermisosService } from '../services/permisos.service';
import { SesionService } from '../services/sesion.service';

/*
 * Estos guards son solo interfaz: evitan mostrar pantallas que el usuario no podría usar.
 * La seguridad real es del backend, que valida token, rol y permiso en cada petición.
 */

/** cliente/mi-cuenta, cliente/mis-pedidos y checkout: sin sesión va a /cliente/login?volver=. */
export const clienteGuard: CanActivateFn = (_ruta, estado) => {
  const sesion = inject(SesionService);
  if (sesion.haySesion()) return true;
  return inject(Router).createUrlTree(['/cliente/login'], { queryParams: { volver: estado.url } });
};

/** Todo admin/** menos admin/login: exige rol admin o staff. */
export const panelGuard: CanActivateFn = (_ruta, estado) => {
  const sesion = inject(SesionService);
  if (sesion.haySesion() && sesion.tieneRol('admin')) return true;
  return inject(Router).createUrlTree(['/admin/login'], { queryParams: { volver: estado.url } });
};

/** Cada ruta del panel declara en `data.permiso` el mismo permiso de MenuService. Sin permiso va al dashboard. */
export const permisoGuard: CanActivateFn = (ruta) => {
  const permiso = ruta.data['permiso'] as string | string[] | null | undefined;
  if (inject(PermisosService).puede(permiso)) return true;
  inject(MensajesService).advertencia('Tu cuenta no tiene acceso a esa pantalla.');
  return inject(Router).createUrlTree(['/admin']);
};
