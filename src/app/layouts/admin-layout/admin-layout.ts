import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { MenuService } from '../../core/services/menu.service';
import { SesionService } from '../../core/services/sesion.service';
import { Campana } from '../../shared/components/campana/campana';
import { SelectorTema } from '../../shared/components/selector-tema/selector-tema';

const NOMBRES_ROL: Record<string, string> = { ADM: 'Administrador', REC: 'Recepción', ENT: 'Entrenador', CON: 'Contabilidad' };

/** Panel: sidebar agrupado por áreas (offcanvas bajo 1024 px), barra superior y migas de pan. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectorTema, Campana],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .barra-lateral { width: 17rem; background: var(--color-superficie); border-right: 1px solid var(--color-borde-suave); }
    .grupo { letter-spacing: .04em; text-transform: uppercase; font-size: .75rem; color: var(--color-texto-suave); }
    .enlace { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .5rem .75rem; border-radius: .375rem; color: var(--color-texto); text-decoration: none; }
    .enlace:hover { background: var(--color-superficie-2); }
    .enlace.active { background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-weight: 600; }
    @media (min-width: 1024px) { .contenido { margin-left: 17rem; } .barra-lateral { position: fixed; top: 0; bottom: 0; left: 0; overflow-y: auto; } }
  `,
  template: `
    <a class="saltar-contenido" href="#contenido" (click)="saltar($event)">Saltar al contenido</a>

    @if (menuAbierto()) {
      <div class="offcanvas-backdrop fade show d-lg-none" (click)="menuAbierto.set(false)" aria-hidden="true"></div>
    }
    <aside class="barra-lateral offcanvas-lg offcanvas-start" [class.show]="menuAbierto()" id="menu-panel" aria-label="Menú del panel">
      <div class="p-3">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <a routerLink="/admin" class="d-inline-flex" aria-label="Planeta Fitness, panel: ir al dashboard">
            <img src="img/logo/logo-planeta.png" alt="Planeta Fitness" width="62" height="56" />
          </a>
          <button type="button" class="btn-close d-lg-none" aria-label="Cerrar el menú" (click)="menuAbierto.set(false)"></button>
        </div>
        <nav aria-label="Secciones del panel">
          <a class="enlace" [routerLink]="menu.inicio.ruta" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
            <i class="bi" [class]="'bi-' + menu.inicio.icono" aria-hidden="true"></i> {{ menu.inicio.texto }}
          </a>
          @for (g of grupos(); track g.grupo) {
            <h2 class="grupo mt-3 mb-1 px-2">{{ g.grupo }}</h2>
            <ul class="list-unstyled mb-0">
              @for (e of g.entradas; track e.texto) {
                <li>
                  <a class="enlace" [routerLink]="menu.enlace(e).ruta" [queryParams]="menu.enlace(e).params" [fragment]="e.fragmento" routerLinkActive="active" ariaCurrentWhenActive="page">
                    <i class="bi" [class]="'bi-' + e.icono" aria-hidden="true"></i> {{ e.texto }}
                  </a>
                </li>
              }
            </ul>
          }
        </nav>
      </div>
    </aside>

    <div class="contenido">
      <header class="sticky-top d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom bg-body px-3 py-2">
        <div class="d-flex align-items-center gap-2">
          <button type="button" class="btn btn-outline-secondary d-lg-none" aria-controls="menu-panel" [attr.aria-expanded]="menuAbierto()" aria-label="Abrir el menú del panel" (click)="menuAbierto.set(true)">
            <i class="bi bi-list" aria-hidden="true"></i>
          </button>
          <nav aria-label="Migas de pan">
            <ol class="breadcrumb mb-0">
              <li class="breadcrumb-item"><a routerLink="/admin">Panel</a></li>
              @if (paginaActual(); as p) {
                <li class="breadcrumb-item active" aria-current="page">{{ p }}</li>
              }
            </ol>
          </nav>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2">
          <app-campana />
          <app-selector-tema />
          <span class="small text-end">
            <strong>{{ nombreCompleto() }}</strong><br />
            <span class="text-body-secondary">{{ rol() }}</span>
          </span>
          <button type="button" class="btn btn-outline-secondary" (click)="cerrarSesion()"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Cerrar sesión</button>
        </div>
      </header>
      <main id="contenido" class="p-3 p-lg-4" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AdminLayout {
  protected readonly menu = inject(MenuService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly menuAbierto = signal(false);
  private readonly url = signal(this.router.url);

  protected readonly grupos = computed(() => {
    this.sesion.usuario();
    return this.menu.visible();
  });
  protected readonly paginaActual = computed(() => {
    const entrada = this.menu.entradaDeRuta(this.url());
    return entrada && entrada.ruta !== '/admin' ? entrada.texto : '';
  });
  protected readonly nombreCompleto = computed(() => {
    const u = this.sesion.usuario();
    return [u?.nombre, u?.apellido].filter(Boolean).join(' ') || String(u?.login ?? 'Usuario');
  });
  protected readonly rol = computed(() => {
    const codigos = this.sesion.codigosRol();
    return codigos.map((c) => NOMBRES_ROL[c] ?? c).join(', ') || 'Personal';
  });

  constructor() {
    // La barra superior es fija (sticky-top): las anclas que Angular desplaza dejan su alto libre arriba.
    inject(ViewportScroller).setOffset(() => [0, (document.querySelector<HTMLElement>('header.sticky-top')?.offsetHeight ?? 0) + 16]);
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        this.url.set(this.router.url);
        this.menuAbierto.set(false);
      });
  }

  @HostListener('document:keydown.escape')
  protected alEscape(): void {
    this.menuAbierto.set(false);
  }

  protected saltar(evento: Event): void {
    evento.preventDefault();
    document.getElementById('contenido')?.focus();
  }

  protected cerrarSesion(): void {
    this.sesion.cerrarSesion();
    void this.router.navigate(['/admin/login']);
  }
}
