import { Injectable } from '@angular/core';

/** `api.bloquear()` de la referencia: cuando una pantalla se bloquea no debe salir ninguna petición. */
@Injectable({ providedIn: 'root' })
export class ApiBloqueoService {
  private bloqueada = false;
  bloquear(): void { this.bloqueada = true; }
  desbloquear(): void { this.bloqueada = false; }
  estaBloqueada(): boolean { return this.bloqueada; }
}
