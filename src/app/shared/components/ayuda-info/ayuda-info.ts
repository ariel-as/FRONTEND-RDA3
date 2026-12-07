import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/**
 * Ícono de ayuda (ⓘ) con tooltip: aparece al pasar el puntero y al enfocar con teclado,
 * se cierra con Esc (WCAG 1.4.13) y el texto queda enlazado con `aria-describedby`.
 */
@Component({
  selector: 'app-ayuda-info',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: relative; display: inline-flex; vertical-align: middle; }
    .pf-ayuda-btn { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; min-height: 24px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--color-texto-suave); cursor: help; }
    .pf-ayuda-btn:hover { color: var(--color-texto); }
    .pf-tooltip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 1080; width: max-content; max-width: min(18rem, 80vw); padding: .45rem .65rem; border-radius: .5rem; background: var(--color-texto); color: var(--color-fondo); font-size: .8125rem; font-weight: 400; line-height: 1.35; text-align: left; box-shadow: 0 4px 12px rgb(0 0 0 / .2); }
    .pf-tooltip[hidden] { display: none; }
  `,
  template: `
    <button type="button" class="pf-ayuda-btn" [attr.aria-label]="'Ayuda: ' + etiqueta()" [attr.aria-describedby]="id" (focus)="visible.set(true)" (blur)="visible.set(false)" (mouseenter)="visible.set(true)" (mouseleave)="visible.set(false)" (click)="visible.set(!visible())" (keydown.escape)="visible.set(false)">
      <i class="bi bi-info-circle" aria-hidden="true"></i>
    </button>
    <span role="tooltip" class="pf-tooltip" [id]="id" [hidden]="!visible()">{{ texto() }}</span>
  `,
})
export class AyudaInfo {
  private static contador = 0;
  protected readonly id = `ayuda-info-${++AyudaInfo.contador}`;
  readonly texto = input.required<string>();
  /** Nombre del campo, para el nombre accesible del botón. */
  readonly etiqueta = input('este campo');
  protected readonly visible = signal(false);
}
