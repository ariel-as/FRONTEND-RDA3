import { DestroyRef, Injectable, afterNextRender, inject } from '@angular/core';
import { ponerEjemplo } from '../../shared/ejemplos';

/**
 * Pone un `placeholder` con ejemplo real («Ej.: …») a los campos de texto y número que no lo tienen,
 * en todas las pantallas (también los que aparecen después, como los de un diálogo).
 */
@Injectable({ providedIn: 'root' })
export class EjemplosService {
  private observador: MutationObserver | null = null;
  private pendiente = false;

  constructor() {
    afterNextRender(() => this.iniciar());
    inject(DestroyRef).onDestroy(() => this.observador?.disconnect());
  }

  private iniciar(): void {
    if (typeof MutationObserver === 'undefined') return;
    this.aplicar();
    this.observador = new MutationObserver(() => this.programar());
    this.observador.observe(document.body, { childList: true, subtree: true });
  }

  private programar(): void {
    if (this.pendiente) return;
    this.pendiente = true;
    requestAnimationFrame(() => {
      this.pendiente = false;
      this.aplicar();
    });
  }

  private aplicar(): void {
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input.form-control:not([placeholder]), textarea.form-control:not([placeholder])').forEach((el) => ponerEjemplo(el));
  }
}
