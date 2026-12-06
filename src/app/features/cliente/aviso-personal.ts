import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Las cuentas del personal no tienen pedidos ni planes de cliente: se les ofrece ir al panel sin consultar la API. */
@Component({
  selector: 'app-aviso-personal',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card card-body">
      <p>Esta es el área de clientes. Tu cuenta es del personal del gimnasio.</p>
      <a routerLink="/admin" class="btn btn-primary align-self-start">Ir al panel administrativo</a>
    </div>
  `,
})
export class AvisoPersonal {}
