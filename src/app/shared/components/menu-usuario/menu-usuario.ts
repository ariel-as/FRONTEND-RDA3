import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TemaService } from '../../../core/services/tema.service';

/** Iniciales para el avatar: primera letra del nombre y del apellido (o de las dos primeras palabras). */
export function iniciales(nombre: string): string {
  const partes = String(nombre ?? '').trim().split(/[\s@._-]+/).filter(Boolean);
  const letras = partes.length > 1 ? partes[0][0] + partes[1][0] : (partes[0] ?? '?').slice(0, 2);
  return letras.toUpperCase();
}

/**
 * Menú de usuario del panel: avatar circular amarillo con iniciales, nombre y rol.
 * Patrón de botón de menú (WAI-ARIA): flechas para moverse, Esc cierra y devuelve el foco, clic fuera cierra.
 */
@Component({
  selector: 'app-menu-usuario',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { position: relative; display: inline-block; }
    .disparador { display: inline-flex; align-items: center; gap: .5rem; min-height: 40px; padding: 0 .25rem; border: 0; border-radius: 999px; background: transparent; color: var(--color-texto); }
    .disparador:hover { background: var(--color-superficie-2); }
    .avatar { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex: none; border-radius: 50%; background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-weight: 700; font-size: .9rem; letter-spacing: .02em; }
    .quien { line-height: 1.15; text-align: start; max-width: 12rem; }
    .quien strong, .quien span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .menu { position: absolute; right: 0; top: calc(100% + .4rem); z-index: 1060; min-width: 14rem; padding: .4rem; background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: .6rem; box-shadow: 0 8px 24px rgb(0 0 0 / .18); }
    .cabecera { padding: .5rem .75rem .6rem; border-bottom: 1px solid var(--color-borde-suave); margin-bottom: .3rem; }
    .item { display: flex; align-items: center; gap: .6rem; width: 100%; min-height: 40px; padding: .4rem .75rem; border: 0; border-radius: .4rem; background: transparent; color: var(--color-texto); text-decoration: none; text-align: start; }
    .item:hover, .item:focus-visible { background: var(--color-superficie-2); }
    .item.peligro { color: var(--color-error); font-weight: 600; }
    hr { margin: .3rem 0; border-color: var(--color-borde-suave); opacity: 1; }
  `,
  template: `
    <button
      #disparador
      type="button"
      class="disparador"
      id="menu-usuario-boton"
      aria-haspopup="menu"
      aria-controls="menu-usuario"
      [attr.aria-expanded]="abierto()"
      [attr.aria-label]="'Menú de usuario: ' + nombre() + ', ' + rol()"
      [attr.title]="nombre()"
      (click)="alternar()"
      (keydown.arrowDown)="abrir(0, $event)"
      (keydown.arrowUp)="abrir(-1, $event)"
    >
      <span class="avatar" aria-hidden="true">{{ letras() }}</span>
      <span class="quien small d-none d-md-block" aria-hidden="true">
        <strong>{{ nombre() }}</strong>
        <span class="text-body-secondary">{{ rol() }}</span>
      </span>
      <i class="bi bi-chevron-down small d-none d-md-inline" aria-hidden="true"></i>
    </button>
    @if (abierto()) {
      <div #menu class="menu" id="menu-usuario" role="menu" aria-labelledby="menu-usuario-boton">
        <div class="cabecera small d-md-none" role="presentation">
          <strong class="d-block">{{ nombre() }}</strong>
          <span class="text-body-secondary">{{ rol() }}</span>
        </div>
        <a class="item" role="menuitem" tabindex="-1" routerLink="/" (click)="cerrar(false)"><i class="bi bi-house-door" aria-hidden="true"></i> Ir al sitio</a>
        <button type="button" class="item" role="menuitem" tabindex="-1" (click)="cambiarTema()">
          <i class="bi" [class]="temas.tema() === 'oscuro' ? 'bi-sun-fill' : 'bi-moon-stars-fill'" aria-hidden="true"></i>
          Cambiar tema <span class="ms-auto small text-body-secondary">{{ temas.tema() === 'oscuro' ? 'Oscuro' : 'Claro' }}</span>
        </button>
        <hr role="separator" />
        <button type="button" class="item peligro" role="menuitem" tabindex="-1" (click)="salir()"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Cerrar sesión</button>
      </div>
    }
  `,
})
export class MenuUsuario {
  protected readonly temas = inject(TemaService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly disparador = viewChild<ElementRef<HTMLButtonElement>>('disparador');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');

  readonly nombre = input('Usuario');
  readonly rol = input('');
  readonly cerrarSesion = output<void>();

  protected readonly abierto = signal(false);
  protected readonly letras = computed(() => iniciales(this.nombre()));

  private items(): HTMLElement[] {
    return Array.from(this.menu()?.nativeElement.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  }
  private enfocar(indice: number): void {
    const lista = this.items();
    if (!lista.length) return;
    lista[(indice + lista.length) % lista.length].focus();
  }

  protected alternar(): void {
    if (this.abierto()) this.cerrar(false);
    else this.abrir(0);
  }

  protected abrir(indice: number, evento?: Event): void {
    evento?.preventDefault();
    this.abierto.set(true);
    // El menú se dibuja en el siguiente ciclo: entonces se enfoca su primer (o último) elemento.
    setTimeout(() => this.enfocar(indice));
  }

  cerrar(devolverFoco = true): void {
    this.abierto.set(false);
    if (devolverFoco) this.disparador()?.nativeElement.focus();
  }

  /** Teclado dentro del menú abierto: flechas, Inicio y Fin mueven el foco; Tab lo cierra. */
  @HostListener('keydown', ['$event'])
  protected teclado(evento: KeyboardEvent): void {
    if (!this.abierto() || !this.menu()?.nativeElement.contains(evento.target as Node)) return;
    const lista = this.items();
    const actual = lista.indexOf(document.activeElement as HTMLElement);
    const mover: Record<string, number> = { ArrowDown: actual + 1, ArrowUp: actual - 1, Home: 0, End: -1 };
    if (evento.key in mover) {
      evento.preventDefault();
      this.enfocar(mover[evento.key]);
    } else if (evento.key === 'Tab') {
      this.cerrar(false);
    }
  }

  protected cambiarTema(): void {
    this.temas.alternar();
  }

  protected salir(): void {
    this.abierto.set(false);
    this.cerrarSesion.emit();
  }

  @HostListener('keydown.escape')
  protected alEscape(): void {
    if (this.abierto()) this.cerrar();
  }

  @HostListener('document:click', ['$event'])
  protected alClicFuera(evento: Event): void {
    if (this.abierto() && !this.raiz.nativeElement.contains(evento.target as Node)) this.cerrar(false);
  }
}
