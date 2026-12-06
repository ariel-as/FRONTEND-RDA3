import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoVacio } from '../estado-vacio/estado-vacio';

/** 404 amigable con enlace al inicio. */
@Component({
  selector: 'app-no-encontrado',
  imports: [RouterLink, EstadoVacio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-estado-vacio titulo="No encontramos esta página" mensaje="La dirección no existe o cambió de lugar. Vuelve al inicio para seguir navegando." icono="compass">
      <a routerLink="/" class="btn btn-primary">Ir al inicio</a>
    </app-estado-vacio>
  `,
})
export class NoEncontrado {}
