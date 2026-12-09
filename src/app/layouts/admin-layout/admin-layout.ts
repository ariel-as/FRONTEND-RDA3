import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { EstadoGrupos, MenuService, grupoAbierto } from '../../core/services/menu.service';
import { StorageService } from '../../core/services/storage.service';
import { SesionService } from '../../core/services/sesion.service';
import { Campana } from '../../shared/components/campana/campana';
import { MenuUsuario } from '../../shared/components/menu-usuario/menu-usuario';
import { SelectorTema } from '../../shared/components/selector-tema/selector-tema';

const NOMBRES_ROL: Record<string, string> = { ADM: 'Administrador', REC: 'Recepción', ENT: 'Entrenador', CON: 'Contabilidad' };

/** Panel: sidebar agrupado por áreas (offcanvas bajo 1024 px), barra superior y migas de pan. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectorTema, Campana, MenuUsuario],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host { display: block; }
    .barra-lateral {
      --bl-fondo: #141414; --bl-texto: #e5e5e5; --bl-icono: #b3b3b3; --bl-grupo: #9a9a9a; --bl-hover: #262626;
      --bl-activo: #ffd000; --bl-activo-texto: #1a1a1a; --bl-sep: #2a2a2a;
      width: 17rem; background: var(--bl-fondo) !important; color: var(--bl-texto); border-right: 1px solid var(--bl-sep); transition: width .2s ease;
    }
    .barra-lateral .btn-close { filter: invert(1) grayscale(1) brightness(1.5); }
    .barra-lateral nav ul { border-bottom: 1px solid var(--bl-sep); padding-bottom: .25rem; }
    .grupo-btn { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 44px; padding: .5rem .75rem; border: 0; border-radius: .375rem; background: transparent; letter-spacing: .04em; text-transform: uppercase; font-size: .75rem; font-weight: 600; color: var(--bl-grupo); }
    .grupo-btn:hover { background: var(--bl-hover); color: var(--bl-texto); }
    .btn-colapsar { text-transform: none; letter-spacing: 0; font-size: .875rem; color: var(--bl-texto); }
    .btn-colapsar .bi, .grupo-btn .flecha { color: var(--bl-icono); }
    .grupo-btn .flecha { transition: transform .2s ease; }
    .grupo-btn[aria-expanded='true'] .flecha { transform: rotate(90deg); }
    .enlace { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .5rem .75rem; border-radius: .375rem; color: var(--bl-texto); text-decoration: none; }
    .enlace .bi { font-size: 1.1rem; color: var(--bl-icono); }
    .enlace:hover { background: var(--bl-hover); color: var(--bl-texto); }
    .enlace.active, .enlace.active:hover { background: var(--bl-activo); color: var(--bl-activo-texto); font-weight: 600; }
    .enlace.active .bi { color: var(--bl-activo-texto); }
    .barra-lateral a:focus-visible, .barra-lateral button:focus-visible { outline: 2px solid var(--bl-activo); outline-offset: 2px; box-shadow: none; }
    .enlace.active:focus-visible { outline-color: #fff; }
    .contenido { transition: margin-left .2s ease; }
    @media (min-width: 1024px) {
      .contenido { margin-left: 17rem; }
      .barra-lateral { position: fixed; top: 0; bottom: 0; left: 0; overflow-y: auto; }
      .colapsado .barra-lateral { width: 4.75rem; }
      .colapsado .contenido { margin-left: 4.75rem; }
      .colapsado .texto-menu, .colapsado .grupo-btn .flecha { display: none; }
      .colapsado .enlace { justify-content: center; padding-inline: 0; }
      .colapsado .grupo-btn { justify-content: center; padding-inline: 0; font-size: .65rem; }
      .colapsado .logo-panel { width: 44px; height: auto; }
    }
    @media (prefers-reduced-motion: reduce) { .barra-lateral, .contenido, .grupo-btn .flecha { transition: none; } }
  `,
  template: `
    <div [class.colapsado]="colapsado()">
    <a class="saltar-contenido" href="#contenido" (click)="saltar($event)">Saltar al contenido</a>

    @if (menuAbierto()) {
      <div class="offcanvas-backdrop fade show d-lg-none" (click)="menuAbierto.set(false)" aria-hidden="true"></div>
    }
    <aside class="barra-lateral offcanvas-lg offcanvas-start" data-bs-theme="dark" [class.show]="menuAbierto()" id="menu-panel" aria-label="Menú del panel">
      <div class="p-3">
        <div class="d-flex align-items-center justify-content-between mb-3">
          <a routerLink="/admin" class="d-inline-flex" aria-label="Planeta Fitness, panel: ir al dashboard">
            <img src="img/logo/logo-planeta.png" class="logo-panel" alt="Planeta Fitness" width="62" height="56" />
          </a>
          <button type="button" class="btn-close d-lg-none" aria-label="Cerrar el menú" (click)="menuAbierto.set(false)"></button>
        </div>
        <nav aria-label="Secciones del panel">
          <a class="enlace" [routerLink]="menu.inicio.ruta" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" [attr.title]="colapsado() ? menu.inicio.texto : null">
            <i class="bi" [class]="'bi-' + menu.inicio.icono" aria-hidden="true"></i> <span class="texto-menu">{{ menu.inicio.texto }}</span>
          </a>
          @for (g of grupos(); track g.grupo; let i = $index) {
            <h2 class="h6 mt-2 mb-1">
              <button type="button" class="grupo-btn" [attr.aria-expanded]="estaAbierto(g.grupo)" [attr.aria-controls]="'grupo-menu-' + i" [attr.title]="colapsado() ? g.grupo : null" (click)="alternarGrupo(g.grupo)">
                <span>{{ colapsado() ? g.grupo.slice(0, 3) : g.grupo }}</span>
                <i class="bi bi-chevron-right flecha" aria-hidden="true"></i>
              </button>
            </h2>
            <ul class="list-unstyled mb-0" [id]="'grupo-menu-' + i" [hidden]="!estaAbierto(g.grupo)">
              @for (e of g.entradas; track e.texto) {
                <li>
                  <a class="enlace" [routerLink]="menu.enlace(e).ruta" [queryParams]="menu.enlace(e).params" [fragment]="e.fragmento" routerLinkActive="active" ariaCurrentWhenActive="page" [attr.title]="colapsado() ? e.texto : null" [attr.aria-label]="colapsado() ? e.texto : null">
                    <i class="bi" [class]="'bi-' + e.icono" aria-hidden="true"></i> <span class="texto-menu">{{ e.texto }}</span>
                  </a>
                </li>
              }
            </ul>
          }
          <a class="enlace mt-3" routerLink="/" [attr.title]="colapsado() ? 'Ir al sitio' : null" [attr.aria-label]="colapsado() ? 'Ir al sitio' : null">
            <i class="bi bi-house-door" aria-hidden="true"></i> <span class="texto-menu">Ir al sitio</span>
          </a>
          <button type="button" class="grupo-btn btn-colapsar d-none d-lg-flex mt-3" [attr.aria-pressed]="colapsado()" [attr.aria-label]="colapsado() ? 'Expandir el menú' : 'Colapsar el menú a solo íconos'" [attr.title]="colapsado() ? 'Expandir el menú' : 'Colapsar el menú'" (click)="alternarColapso()">
            <i class="bi" [class]="colapsado() ? 'bi-chevron-double-right' : 'bi-chevron-double-left'" aria-hidden="true"></i>
            <span class="texto-menu">Colapsar</span>
          </button>
        </nav>
      </div>
    </aside>

    <div class="contenido">
      <header class="sticky-top d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom bg-body px-3 py-2">
        <div class="d-flex align-items-center gap-2">
          <button type="button" class="btn btn-outline-secondary pf-btn-icono d-lg-none" title="Abrir el menú" aria-controls="menu-panel" [attr.aria-expanded]="menuAbierto()" aria-label="Abrir el menú del panel" (click)="menuAbierto.set(true)">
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
        <div class="d-flex flex-nowrap align-items-center gap-2">
          <app-campana />
          <app-selector-tema class="d-none d-md-inline-flex" />
          <app-menu-usuario [nombre]="nombreCompleto()" [rol]="rol()" (cerrarSesion)="cerrarSesion()" />
        </div>
      </header>
      <main id="contenido" class="p-3 p-lg-4" tabindex="-1">
        <router-outlet />
      </main>
    </div>
    </div>
  `,
})
export class AdminLayout {
  protected readonly menu = inject(MenuService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  private readonly almacen = inject(StorageService);
  protected readonly menuAbierto = signal(false);
  private readonly url = signal(this.router.url);
  /** Grupos que el usuario abrió o cerró (se recuerdan en localStorage). */
  private readonly gruposGuardados = signal<EstadoGrupos>(this.almacen.leerLocal<EstadoGrupos>('pf_menu_grupos', {}));
  /** Sidebar a solo íconos en escritorio. */
  protected readonly colapsado = signal(this.almacen.leerLocal<boolean>('pf_menu_colapsado', false) === true);
  private readonly grupoActual = computed(() => {
    const e = this.menu.entradaDeRuta(this.url());
    return e && 'grupo' in e ? e.grupo : null;
  });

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

  protected estaAbierto(grupo: string): boolean {
    return this.colapsado() || grupoAbierto(this.gruposGuardados(), grupo, this.grupoActual());
  }

  protected alternarGrupo(grupo: string): void {
    const siguiente = { ...this.gruposGuardados(), [grupo]: !this.estaAbierto(grupo) };
    this.gruposGuardados.set(siguiente);
    this.almacen.escribirLocal('pf_menu_grupos', siguiente);
  }

  protected alternarColapso(): void {
    this.colapsado.set(!this.colapsado());
    this.almacen.escribirLocal('pf_menu_colapsado', this.colapsado());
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
