import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, OnInit, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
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
    .logo { height: 48px; width: auto; transition: height .2s ease; }
    .contador { background: var(--color-texto-sobre-accion); color: var(--color-accion-primaria); border-radius: 1rem; padding: 0 .45rem; margin-left: .35rem; font-size: .8rem; }
    /* La cápsula va fija; --alto-cabecera (en :root) es su alto real, medido con un ResizeObserver, y el contenido empieza debajo. */
    :host { display: block; --cabecera-margen: 12px; }
    .pf-cabecera { position: fixed; top: 0; left: 0; right: 0; z-index: 1030; padding: var(--cabecera-margen) .75rem 0; pointer-events: none; }
    .pf-principal { padding-top: calc(var(--alto-cabecera, 90px) + 1.5rem); }
    /* En el inicio el hero arranca justo debajo de la cápsula, sin franja encima. */
    .pf-principal:has(> app-inicio) { padding-top: var(--alto-cabecera, 90px); }
    .pf-capsula {
      pointer-events: auto; max-width: 1200px; margin: 0 auto; padding: .5rem .75rem .5rem 1rem;
      border-radius: 999px; border: 1px solid var(--color-borde-suave);
      background: color-mix(in srgb, var(--color-superficie) 82%, transparent);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 8px 24px rgb(0 0 0 / .12);
      transition: padding .2s ease, box-shadow .2s ease;
    }
    /* La cápsula mide lo mismo que el contenido del .container de la página (mismos bordes izquierdo y derecho). */
    @media (min-width: 576px) { .pf-capsula { max-width: 516px; } }
    @media (min-width: 768px) { .pf-capsula { max-width: 696px; } }
    @media (min-width: 1024px) { .pf-capsula { max-width: 960px; } }
    @media (min-width: 1280px) { .pf-capsula { max-width: 1176px; } }
    .pf-capsula > * { align-self: center; }
    .pf-capsula .btn, .pf-capsula .nav-link { min-height: 44px; }
    .compacta .pf-capsula { padding-top: .25rem; padding-bottom: .25rem; box-shadow: 0 6px 18px rgb(0 0 0 / .18); }
    .compacta .logo { height: 40px; }
    .pf-capsula .nav-link { transition: none; border-radius: 999px; padding: .5rem .85rem; color: var(--color-texto); font-weight: 600; min-height: 44px; display: inline-flex; align-items: center; }
    .pf-capsula .nav-link:hover { background: var(--color-superficie-2); }
    .pf-capsula .nav-link[aria-current] { background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-weight: 600; }
    .pf-capsula .btn { border-radius: 999px; }
    .offcanvas .nav-link { min-height: 44px; display: flex; align-items: center; color: var(--color-texto); font-weight: 600; border-radius: .5rem; }
    .offcanvas .nav-link[aria-current] { background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-weight: 600; }
    .offcanvas { --bs-offcanvas-bg: var(--color-superficie); visibility: visible; z-index: 1060; }
    .offcanvas-backdrop { z-index: 1055; }
    .offcanvas .offcanvas-header .offcanvas-title { margin: 0; }
    @media (prefers-reduced-motion: reduce) { .logo, .pf-capsula { transition: none; } }
    /* Pie integrado: familia oscura del sitio, línea de acento arriba y el mismo ancho que las secciones. */
    .pf-pie { background: var(--color-fondo); color: var(--color-texto); border-top: 3px solid var(--color-accion-primaria); }
    .pf-pie .logo { height: 64px; }
    .pf-pie a { color: var(--color-texto); text-decoration: none; }
    .pf-pie a:hover, .pf-pie a:focus-visible { color: var(--color-accion-primaria); text-decoration: underline; text-underline-offset: .2em; }
    .pf-pie .bi { color: var(--color-accion-primaria); }
    .pf-pie-lema { color: var(--color-texto-suave); }
    .pf-pie-dato { display: flex; gap: .6rem; align-items: flex-start; margin-bottom: .5rem; }
    .pf-pie-inferior { border-top: 1px solid var(--color-borde-suave); color: var(--color-texto-suave); }
    @media (forced-colors: active) { .pf-pie { border-top: 3px solid CanvasText; } }
    @media (forced-colors: active) { .pf-capsula { border: 2px solid CanvasText; } }
  `,
  template: `
    <a class="saltar-contenido" href="#contenido" (click)="saltar($event)">Saltar al contenido</a>
    <header class="pf-cabecera" [class.compacta]="compacta()">
      <nav class="pf-capsula d-flex align-items-center justify-content-between gap-2" aria-label="Navegación principal">
        <a routerLink="/" class="d-inline-flex" aria-label="Planeta Fitness, ir al inicio">
          <img src="img/logo/logo-planeta.png" class="logo" alt="Planeta Fitness" width="62" height="56" />
        </a>

        <ul class="nav d-none d-lg-flex align-items-center gap-1">
          @for (s of secciones; track s[0]) {
            <li class="nav-item">
              <a class="nav-link" routerLink="/" [fragment]="s[0]" [attr.aria-current]="seccionActiva() === s[0] ? 'location' : null" (click)="irASeccion(s[0])">{{ s[1] }}</a>
            </li>
          }
          <li class="nav-item">
            <a class="nav-link" routerLink="/cliente/nutricion" routerLinkActive="active" ariaCurrentWhenActive="page">Nutrición</a>
          </li>
        </ul>

        <div class="d-flex align-items-center gap-2">
          <div class="d-none d-lg-flex align-items-center gap-2">
            <app-selector-tema />
            @if (sesion.haySesion()) {
              <div class="dropdown">
                <button type="button" class="btn btn-outline-secondary" aria-haspopup="true" aria-controls="menu-cuenta" [attr.aria-expanded]="cuentaAbierta()" (click)="cuentaAbierta.set(!cuentaAbierta())">
                  <i class="bi bi-person-circle" aria-hidden="true"></i> Mi cuenta
                </button>
                <ul id="menu-cuenta" class="dropdown-menu dropdown-menu-end" [class.show]="cuentaAbierta()">
                  <li class="dropdown-item-text">Hola, {{ sesion.nombreCorto() }}</li>
                  @if (sesion.esPersonal()) {
                    <li><a class="dropdown-item" routerLink="/admin" (click)="cuentaAbierta.set(false)"><i class="bi bi-speedometer2" aria-hidden="true"></i> Ir al panel</a></li>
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
          </div>
          @if (sesion.haySesion()) {
            <app-campana />
          }
          <button type="button" class="btn btn-primary" aria-haspopup="dialog" [attr.aria-expanded]="carrito.panelAbierto()" [attr.aria-label]="'Carrito, ' + carrito.cantidad() + (carrito.cantidad() === 1 ? ' artículo' : ' artículos')" title="Carrito" (click)="carrito.abrirPanel()">
            <i class="bi bi-cart3" aria-hidden="true"></i><span class="d-none d-sm-inline"> Carrito</span>
            <span class="contador" aria-hidden="true">{{ carrito.cantidad() }}</span>
          </button>
          <button #botonMenu type="button" class="btn btn-outline-secondary d-lg-none" style="min-width: 44px" aria-haspopup="dialog" aria-controls="menu-publico" [attr.aria-expanded]="menuAbierto()" aria-label="Abrir el menú" title="Menú" (click)="abrirMenu()">
            <i class="bi bi-list" aria-hidden="true"></i>
          </button>
        </div>
      </nav>
    </header>

    @if (menuAbierto()) {
      <div class="offcanvas-backdrop fade show d-lg-none" (click)="cerrarMenu()" aria-hidden="true"></div>
      <div id="menu-publico" class="offcanvas offcanvas-end show d-lg-none" role="dialog" aria-modal="true" aria-labelledby="menu-publico-titulo" tabindex="-1" (keydown.escape)="cerrarMenu()">
        <div class="offcanvas-header d-flex justify-content-between align-items-center gap-3">
          <h2 class="offcanvas-title h5" id="menu-publico-titulo">Menú</h2>
          <button #cerrarMenuBtn type="button" class="btn btn-outline-secondary flex-shrink-0 ms-auto" style="min-width: 44px" aria-label="Cerrar el menú" title="Cerrar" (click)="cerrarMenu()"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
        </div>
        <div class="offcanvas-body d-flex flex-column gap-3">
          <ul class="nav flex-column">
            @for (s of secciones; track s[0]) {
              <li class="nav-item">
                <a class="nav-link" routerLink="/" [fragment]="s[0]" [attr.aria-current]="seccionActiva() === s[0] ? 'location' : null" (click)="irASeccion(s[0]); cerrarMenu()">{{ s[1] }}</a>
              </li>
            }
            <li class="nav-item">
              <a class="nav-link" routerLink="/cliente/nutricion" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="cerrarMenu()">Nutrición</a>
            </li>
          </ul>
          <div class="d-flex flex-wrap align-items-center gap-2 border-top pt-3">
            <app-selector-tema />
            @if (sesion.haySesion()) {
              <span class="small text-body-secondary">Hola, {{ sesion.nombreCorto() }}</span>
            } @else {
              <a routerLink="/cliente/login" class="btn btn-outline-secondary"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Ingresar</a>
            }
          </div>
          @if (sesion.haySesion()) {
            <ul class="nav flex-column">
              @if (sesion.esPersonal()) {
                <li class="nav-item"><a class="nav-link" routerLink="/admin"><i class="bi bi-speedometer2 me-2" aria-hidden="true"></i>Ir al panel</a></li>
              } @else {
                <li class="nav-item"><a class="nav-link" routerLink="/cliente/mi-cuenta">Mi cuenta</a></li>
                <li class="nav-item"><a class="nav-link" routerLink="/cliente/mis-pedidos">Mis pedidos</a></li>
              }
              <li class="nav-item"><button type="button" class="nav-link w-100 text-start" (click)="cerrarSesion()">Cerrar sesión</button></li>
            </ul>
          }
        </div>
      </div>
    }

    <main id="contenido" class="pf-principal container pb-5" tabindex="-1">
      <router-outlet />
    </main>

    <footer class="pf-pie pt-5" data-bs-theme="dark">
      <div class="container">
        <div class="row g-4">
          <div class="col-12 col-md-6 col-lg-3">
            <img src="img/logo/logo-planeta.png" class="logo" alt="Planeta Fitness" width="71" height="64" loading="lazy" />
            <p class="mt-3 mb-1 fw-bold text-uppercase">Entrena. Supera. Evoluciona.</p>
            <p class="small pf-pie-lema mb-0">Gimnasio de dos pisos en Quito, Ecuador.</p>
          </div>
          <nav class="col-6 col-md-3 col-lg-2" aria-label="Secciones del sitio">
            <h2 class="h6">Secciones</h2>
            <ul class="list-unstyled small">
              @for (s of secciones.slice(1); track s[0]) {
                <li><a routerLink="/" [fragment]="s[0]" (click)="irASeccion(s[0])">{{ s[1] }}</a></li>
              }
              <li><a routerLink="/cliente/nutricion">Nutrición</a></li>
            </ul>
          </nav>
          <nav class="col-6 col-md-3 col-lg-2" aria-label="Accesos">
            <h2 class="h6">Accesos</h2>
            <ul class="list-unstyled small">
              <li><a routerLink="/cliente/login">Inscríbete / Inicia sesión</a></li>
              <li><a routerLink="/checkout">Finalizar compra</a></li>
              <li><a routerLink="/admin/login">Acceso administrativo</a></li>
            </ul>
          </nav>
          <div class="col-12 col-md-6 col-lg-2">
            <h2 class="h6">Horario</h2>
            <div class="pf-pie-dato small">
              <i class="bi bi-clock" aria-hidden="true"></i>
              <ul class="list-unstyled mb-0">
                @for (h of identidad.datos().horarios; track $index) {
                  <li><strong>{{ h.dia }}:</strong> {{ h.abierto === 'N' ? 'Cerrado' : (h.horaApertura || '').slice(0, 5) + ' a ' + (h.horaCierre || '').slice(0, 5) }}</li>
                } @empty {
                  <li>Lunes a viernes: 06:00 a 21:00</li>
                  <li>Sábado: 09:00 a 12:00</li>
                  <li>Domingo: cerrado</li>
                }
              </ul>
            </div>
          </div>
          <div class="col-12 col-md-6 col-lg-3">
            <h2 class="h6">Contacto</h2>
            <p class="pf-pie-dato small"><i class="bi bi-geo-alt" aria-hidden="true"></i><span>{{ identidad.datos().direccion }}</span></p>
            @if (identidad.datos().telefono) {
              <p class="pf-pie-dato small"><i class="bi bi-telephone" aria-hidden="true"></i><a [attr.href]="'tel:' + identidad.datos().telefono">{{ identidad.datos().telefono }}</a></p>
            }
            <p class="pf-pie-dato small text-break"><i class="bi bi-envelope" aria-hidden="true"></i><a [attr.href]="'mailto:' + identidad.datos().correo">{{ identidad.datos().correo }}</a></p>
          </div>
        </div>
        <div class="pf-pie-inferior d-flex flex-column flex-md-row justify-content-between gap-1 small mt-4 py-3">
          <p class="mb-0">© {{ anio }} {{ identidad.datos().nombre }}. Proyecto académico.</p>
          <p class="mb-0">Catálogo actualizado: {{ ultima() }}</p>
        </div>
      </div>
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
  private readonly destroyRef = inject(DestroyRef);

  protected readonly secciones = SECCIONES;
  protected readonly anio = new Date().getFullYear();
  protected readonly ultima = computed(() => {
    const t = this.identidad.ultimaActualizacion();
    const f = t ? new Date(t) : null;
    return f && !Number.isNaN(f.getTime()) ? f.toLocaleString('es-EC') : 'sin registro';
  });
  protected readonly menuAbierto = signal(false);
  protected readonly cuentaAbierta = signal(false);
  /** La cápsula se compacta al bajar. */
  protected readonly compacta = signal(false);
  /** Sección del inicio visible (scroll-spy). */
  protected readonly seccionActiva = signal<string | null>(null);
  private readonly botonMenu = viewChild<ElementRef<HTMLButtonElement>>('botonMenu');
  private readonly cerrarMenuBtn = viewChild<ElementRef<HTMLButtonElement>>('cerrarMenuBtn');
  private esperandoCuadro = false;
  /** Tras un clic en el menú, el scroll-spy espera a que termine el desplazamiento (no pelea con el enlace elegido). */
  private spyPausado = false;
  private finPausa?: ReturnType<typeof setTimeout>;

  constructor() {
    // La cabecera es fija (sticky-top): las anclas que Angular desplaza dejan su alto libre arriba.
    inject(ViewportScroller).setOffset(() => [0, (document.querySelector<HTMLElement>('header.pf-cabecera')?.offsetHeight ?? 0) + 16]);
    // Al navegar se cierran los menús y el foco vuelve al contenido (lectores de pantalla).
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        this.menuAbierto.set(false);
        this.cuentaAbierta.set(false);
        this.carrito.recargar();
        setTimeout(() => this.actualizarScroll(), 300);
      });
    afterNextRender(() => {
      this.actualizarScroll();
      this.medirCabecera();
    });
  }

  /** Mide el alto real de la cabecera y lo publica en --alto-cabecera (:root). Mientras está compacta no cambia, para no mover el contenido al bajar. */
  private medirCabecera(): void {
    const cabecera = document.querySelector<HTMLElement>('header.pf-cabecera');
    if (!cabecera || typeof ResizeObserver === 'undefined') return;
    const raiz = document.documentElement;
    const observador = new ResizeObserver(() => {
      if (this.compacta() && raiz.style.getPropertyValue('--alto-cabecera')) return;
      raiz.style.setProperty('--alto-cabecera', `${Math.ceil(cabecera.getBoundingClientRect().height)}px`);
    });
    observador.observe(cabecera);
    this.destroyRef.onDestroy(() => {
      observador.disconnect();
      raiz.style.removeProperty('--alto-cabecera');
    });
  }

  @HostListener('window:scroll')
  protected alDesplazar(): void {
    if (this.esperandoCuadro) return;
    this.esperandoCuadro = true;
    requestAnimationFrame(() => {
      this.esperandoCuadro = false;
      this.actualizarScroll();
    });
  }

  /** Compacta la cápsula y marca la sección del inicio que está a la vista. */
  private actualizarScroll(): void {
    this.compacta.set(window.scrollY > 24);
    if (this.spyPausado) return;
    const limite = (document.querySelector<HTMLElement>('header.pf-cabecera')?.offsetHeight ?? 0) + 48;
    let activa: string | null = null;
    for (const [id] of SECCIONES) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= limite) activa = id;
    }
    this.seccionActiva.set(this.router.url.split(/[?#]/)[0] === '/' ? activa : null);
  }

  /** Marca la sección al instante y pausa el scroll-spy hasta que termina el desplazamiento. */
  protected irASeccion(id: string): void {
    this.seccionActiva.set(id);
    this.spyPausado = true;
    clearTimeout(this.finPausa);
    const reanudar = (): void => {
      window.removeEventListener('scrollend', reanudar);
      clearTimeout(this.finPausa);
      this.spyPausado = false;
      this.actualizarScroll();
    };
    window.addEventListener('scrollend', reanudar);
    this.finPausa = setTimeout(reanudar, 1500);
  }

  protected abrirMenu(): void {
    this.menuAbierto.set(true);
    setTimeout(() => this.cerrarMenuBtn()?.nativeElement.focus());
  }

  protected cerrarMenu(): void {
    this.menuAbierto.set(false);
    this.botonMenu()?.nativeElement.focus();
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
    this.menuAbierto.set(false);
    void this.router.navigate(['/']);
  }
}
