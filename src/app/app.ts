import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TemaService } from './core/services/tema.service';
import { AvisoServidor } from './shared/components/aviso-servidor/aviso-servidor';
import { DialogoConfirmacion } from './shared/components/dialogo-confirmacion/dialogo-confirmacion';
import { Mensaje } from './shared/components/mensaje/mensaje';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Mensaje, DialogoConfirmacion, AvisoServidor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <router-outlet />
    <app-mensaje [global]="true" />
    <app-dialogo-confirmacion />
    <app-aviso-servidor />
  `,
})
export class App {
  // Se instancia al arrancar para aplicar el tema guardado o el del sistema.
  protected readonly tema = inject(TemaService);
}
