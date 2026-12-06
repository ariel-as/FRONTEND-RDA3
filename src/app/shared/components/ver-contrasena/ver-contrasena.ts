import { ChangeDetectionStrategy, Component, model } from '@angular/core';

/** Ojo para mostrar u ocultar la contraseña (contrasena.view.js). El input enlaza su `type` con `visible`. */
@Component({
  selector: 'app-ver-contrasena',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn-outline-secondary" [attr.aria-pressed]="visible()" [attr.aria-label]="visible() ? 'Ocultar la contraseña' : 'Mostrar la contraseña'" title="Mostrar u ocultar la contraseña" (click)="visible.set(!visible())">
      <i class="bi" [class]="visible() ? 'bi-eye-slash' : 'bi-eye'" aria-hidden="true"></i>
    </button>
  `,
})
export class VerContrasena {
  readonly visible = model(false);
}
