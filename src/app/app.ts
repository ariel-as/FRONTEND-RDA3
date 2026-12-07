import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { EjemplosService } from './core/services/ejemplos.service';
import { TemaService } from './core/services/tema.service';
import { AvisoServidor } from './shared/components/aviso-servidor/aviso-servidor';
import { DialogoConfirmacion } from './shared/components/dialogo-confirmacion/dialogo-confirmacion';
import { DetalleDialogo } from './shared/detalle-dialogo/detalle-dialogo';
import { FacturaDialogo } from './shared/factura/factura-dialogo';
import { FormularioDialogo } from './shared/formulario-dialogo/formulario-dialogo';
import { Mensaje } from './shared/components/mensaje/mensaje';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Mensaje, DialogoConfirmacion, FormularioDialogo, DetalleDialogo, FacturaDialogo, AvisoServidor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    <app-mensaje [global]="true" />
    <app-dialogo-confirmacion />
    <app-formulario-dialogo />
    <app-detalle-dialogo />
    @defer (on idle) {
      <app-factura-dialogo />
    }
    <app-aviso-servidor />
  `,
})
export class App {
  // Se instancia al arrancar para aplicar el tema guardado o el del sistema.
  protected readonly tema = inject(TemaService);
  // Ejemplos «Ej.: …» en los campos que no tienen placeholder (H6/H10).
  protected readonly ejemplos = inject(EjemplosService);
}
