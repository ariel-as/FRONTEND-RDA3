import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { CarritoService } from '../../core/services/carrito.service';
import { IdentidadService } from '../../core/services/identidad.service';
import { SesionService } from '../../core/services/sesion.service';
import { AvisoCookies } from '../../features/publico/carrito/aviso-cookies';
import { PanelCarrito } from '../../features/publico/carrito/panel-carrito';
import { Campana } from '../../shared/components/campana/campana';
import { SelectorTema } from '../../shared/components/selector-tema/selector-tema';

const SECCIONES: [string, string][] = [
  ['inicio', 'Inicio'],
  ['planes', 'Planes'],
  ['tienda', 'Tienda'],
  ['clases', 'Clases'],
  ['rutinas', 'Rutinas'],
  ['contacto', 'Contacto'],
];

/** Sitio público: encabezado con logo, navegación, carrito y cuenta; contenido; pie con los datos del gimnasio. */
@Component({
  selector: 'app-publico-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectorTema, Campana, PanelCarrito, AvisoCookies],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .logo { height: 56px; width: auto; }
    .contador { background: var(--color-texto-sobre-accion); color: var(--color-accion-primaria); border-radius: 1rem; padding: 0 .45rem; margin-left: .35rem; font-size: .8rem; }
  `,
  template: `
    <a class="saltar-contenido" href="#contenido" (click)="saltar($event)">Saltar al contenido</a>
    <header class="sticky-top border-bottom bg-body">
      <nav class="container d-flex flex-wrap align-items-center justify-content-between gap-2 py-2" aria-label="Navegación principal">
        <a routerLink="/" class="d-inline-flex" aria-label="Planeta Fitness, ir al inicio">
          <img src="img/logo/logo-planeta.png" class="logo" alt="Planeta Fitness" width="62" height="56" />
        </a>

        <button type="button" class="btn btn-outline-secondary d-lg-none" aria-controls="menu-publico" [attr.aria-expanded]="menuAbierto()" (click)="menuAbierto.set(!menuAbierto())">
          <i class="bi bi-list" aria-hidden="true"></i> Menú
        </button>

        <div id="menu-publico" class="flex-grow-1 flex-lg-grow-0 d-lg-flex align-items-lg-center gap-lg-3" [class.d-none]="!menuAbierto()">
          <ul class="nav flex-column flex-lg-row">
            @for (s of secciones; track s[0]) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/" [fragment]="s[0]" (click)="menuAbierto.set(false)">{{ s[1] }}</a>
              </li>
            }
            <li class="nav-item">
              <a class="nav-link" routerLink="/cliente/nutricion" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="menuAbierto.set(false)">Nutrición</a>
            </li>
          </ul>
          <div class="d-flex flex-wrap align-items-center gap-2 mt-2 mt-lg-0">
            <app-selector-tema />
            @if (sesion.haySesion()) {
              <app-campana />
              <div class="dropdown">
                <button type="button" class="btn btn-outline-secondary" aria-haspopup="true" aria-controls="menu-cuenta" [attr.aria-expanded]="cuentaAbierta()" (click)="cuentaAbierta.set(!cuentaAbierta())">
                  <i class="bi bi-person-circle" aria-hidden="true"></i> Mi cuenta
                </button>
                <ul id="menu-cuenta" class="dropdown-menu dropdown-menu-end" [class.show]="cuentaAbierta()">
                  <li class="dropdown-item-text">Hola, {{ sesion.nombreCorto() }}</li>
                  @if (sesion.esPersonal()) {
                    <li><a class="dropdown-item" routerLink="/admin" (click)="cuentaAbierta.set(false)">Ir al panel administrativo</a></li>
                  } @else {
                    <li><a class="dropdown-item" routerLink="/cliente/mi-cuenta" (click)="cuentaAbierta.set(false)">Mi cuenta</a></li>
                    <li><a class="dropdown-item" routerLink="/cliente/mis-pedidos" (click)="cuentaAbierta.set(false)">Mis pedidos</a></li>
                  }
                  <li><button type="button" class="dropdown-item" (click)="cerrarSesion()">Cerrar sesión</button></li>
                </ul>
              </div>
            } @else {
              <a routerLink="/cliente/login" class="btn btn-outline-secondary"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Ingresar</a>
            }
            <button type="button" class="btn btn-primary" aria-haspopup="dialog" [attr.aria-expanded]="carrito.panelAbierto()" [attr.aria-label]="'Carrito, ' + carrito.cantidad() + (carrito.cantidad() === 1 ? ' artículo' : ' artículos')" (click)="carrito.abrirPanel()">
              <i class="bi bi-cart3" aria-hidden="true"></i> Carrito
              <span class="contador" aria-hidden="true">{{ carrito.cantidad() }}</span>
            </button>
          </div>
        </div>
      </nav>
    </header>

    <main id="contenido" class="container py-4" tabindex="-1">
      <router-outlet />
    </main>

    <footer class="border-top bg-body-tertiary mt-5 py-4">
      <div class="container row g-4 mx-auto">
        <div class="col-12 col-md-6 col-lg-3">
          <img src="img/logo/logo-planeta.png" class="logo" alt="Planeta Fitness" width="62" height="56" loading="lazy" />
          <p class="mt-2 small">Gimnasio en Quito, Ecuador. Entrena. Supera. Evoluciona.</p>
        </div>
        <nav class="col-12 col-md-6 col-lg-3" aria-label="Secciones del sitio">
          <h2 class="h6">Secciones</h2>
          <ul class="list-unstyled">
            @for (s of secciones.slice(1); track s[0]) {
              <li><a routerLink="/" [fragment]="s[0]">{{ s[1] }}</a></li>
            }
            <li><a routerLink="/cliente/nutricion">Nutrición</a></li>
          </ul>
        </nav>
        <nav class="col-12 col-md-6 col-lg-3" aria-label="Accesos">
          <h2 class="h6">Accesos</h2>
          <ul class="list-unstyled">
            <li><a routerLink="/cliente/login">Inscríbete / Inicia sesión</a></li>
            <li><a routerLink="/checkout">Finalizar compra</a></li>
            <li><a routerLink="/admin/login">Acceso administrativo</a></li>
          </ul>
        </nav>
        <div class="col-12 col-md-6 col-lg-3">
          <h2 class="h6">Contacto</h2>
          <p class="mb-1 small">{{ identidad.datos().direccion }}</p>
          <p class="mb-1 small"><a [attr.href]="'mailto:' + identidad.datos().correo">{{ identidad.datos().correo }}</a></p>
          @if (identidad.datos().telefono) {
            <p class="mb-1 small"><a [attr.href]="'tel:' + identidad.datos().telefono">{{ identidad.datos().telefono }}</a></p>
          }
        </div>
      </div>
      <p class="container small text-center text-body-secondary mt-3 mb-1">Catálogo actualizado: {{ ultima() }}</p>
      <p class="container small text-center mt-0 mb-0">© {{ anio }} {{ identidad.datos().nombre }}. Proyecto académico.</p>
    </footer>
    <app-panel-carrito />
    <app-aviso-cookies />
  `,
})
export class PublicoLayout implements OnInit {
  protected readonly sesion = inject(SesionService);
  protected readonly carrito = inject(CarritoService);
  protected readonly identidad = inject(IdentidadService);
  private readonly router = inject(Router);

  protected readonly secciones = SECCIONES;
  protected readonly anio = new Date().getFullYear();
  protected readonly ultima = computed(() => {
    const t = this.identidad.ultimaActualizacion();
    const f = t ? new Date(t) : null;
    return f && !Number.isNaN(f.getTime()) ? f.toLocaleString('es-EC') : 'sin registro';
  });
  protected readonly menuAbierto = signal(false);
  protected readonly cuentaAbierta = signal(false);

  constructor() {
    // La cabecera es fija (sticky-top): las anclas que Angular desplaza dejan su alto libre arriba.
    inject(ViewportScroller).setOffset(() => [0, (document.querySelector<HTMLElement>('header.sticky-top')?.offsetHeight ?? 0) + 16]);
    // Al navegar se cierran los menús y el foco vuelve al contenido (lectores de pantalla).
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        this.menuAbierto.set(false);
        this.cuentaAbierta.set(false);
        this.carrito.recargar();
      });
  }

  ngOnInit(): void {
    void this.identidad.cargar();
  }

  protected saltar(evento: Event): void {
    evento.preventDefault();
    document.getElementById('contenido')?.focus();
  }

  protected cerrarSesion(): void {
    this.sesion.cerrarSesion();
    this.cuentaAbierta.set(false);
    void this.router.navigate(['/']);
  }
}
