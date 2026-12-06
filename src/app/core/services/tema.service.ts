import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { CLAVES, StorageService } from './storage.service';

export type Tema = 'claro' | 'oscuro';

/** Tema claro/oscuro: lo guardado en localStorage (`pf_tema`) o, si no hay, el del sistema. */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly storage = inject(StorageService);
  private readonly doc = inject(DOCUMENT);

  readonly tema = signal<Tema>(this.inicial());

  constructor() {
    this.aplicar(this.tema());
  }

  private preferidoDelSistema(): Tema {
    const mm = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    return mm?.matches ? 'oscuro' : 'claro';
  }

  private inicial(): Tema {
    const guardado = this.storage.leerLocal<string | null>(CLAVES.tema, null);
    return guardado === 'claro' || guardado === 'oscuro' ? guardado : this.preferidoDelSistema();
  }

  private aplicar(tema: Tema): void {
    this.doc.documentElement.setAttribute('data-bs-theme', tema === 'oscuro' ? 'dark' : 'light');
  }

  /** Elige un tema y lo guarda. */
  establecer(tema: Tema): void {
    this.tema.set(tema);
    this.aplicar(tema);
    this.storage.escribirLocal(CLAVES.tema, tema);
  }

  alternar(): void {
    this.establecer(this.tema() === 'oscuro' ? 'claro' : 'oscuro');
  }
}
