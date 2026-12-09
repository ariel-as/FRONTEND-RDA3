import { NgTemplateOutlet, ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Registro } from '../../../core/models/dominio.models';
import { CatalogoService, ResultadoCatalogo } from '../../../core/services/catalogo.service';
import { CarritoService } from '../../../core/services/carrito.service';
import { IdentidadService } from '../../../core/services/identidad.service';
import { MensajesService } from '../../../core/services/mensajes.service';
import { EstadoVacio } from '../../../shared/components/estado-vacio/estado-vacio';
import { TarjetaClase } from '../tarjetas/tarjeta-clase';
import { TarjetaEntrenador } from '../tarjetas/tarjeta-entrenador';
import { TarjetaPlan } from '../tarjetas/tarjeta-plan';
import { TarjetaProducto } from '../tarjetas/tarjeta-producto';
import { TarjetaServicio } from '../tarjetas/tarjeta-servicio';
import { Contacto } from './contacto';
import { anclaCategoria, iconoCategoria, planRecomendado } from '../tienda/categorias';


const DETALLE_NIVEL: Record<string, string> = {
  PRI: 'Técnica básica, adaptación y rutinas de cuerpo completo para empezar con seguridad.',
  INT: 'Rutinas divididas por grupos musculares y más volumen para seguir progresando.',
  AVA: 'Planificación exigente de fuerza e hipertrofia con seguimiento del entrenador.',
};
/** Presentación de cada nivel: ícono, insignia y lo que incluye. */
const INFO_NIVEL: Record<string, { icono: string; insignia: string; puntos: string[] }> = {
  PRI: { icono: 'emoji-smile', insignia: 'Nivel 1', puntos: ['Técnica y postura', 'Cuerpo completo', 'Adaptación progresiva'] },
  INT: { icono: 'graph-up-arrow', insignia: 'Nivel 2', puntos: ['Rutinas divididas', 'Más volumen', 'Progresión semanal'] },
  AVA: { icono: 'lightning-charge-fill', insignia: 'Nivel 3', puntos: ['Fuerza e hipertrofia', 'Planificación exigente', 'Seguimiento del entrenador'] },
};
const ORDEN_NIVEL: Record<string, number> = { PRI: 1, INT: 2, AVA: 3 };
const NUMEROS: Record<string, number> = { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };

/** Ordena a los entrenadores por el número de su nombre ("Entrenador uno") y luego por registro. */
function numeroDelNombre(e: Registro): number | null {
  const m = String(e['nombre'] ?? '').toLocaleLowerCase('es').match(/\b(?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|\d+)\b/);
  if (!m) return null;
  return /^\d+$/.test(m[0]) ? Number(m[0]) : (NUMEROS[m[0]] ?? null);
}
export function compararEntrenadores(a: Registro, b: Registro): number {
  const na = numeroDelNombre(a);
  const nb = numeroDelNombre(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  if (na !== null && nb === null) return -1;
  if (na === null && nb !== null) return 1;
  const fecha = (e: Registro): number => {
    const t = new Date(String(e['createdAt'] ?? e['fechaRegistro'] ?? e['fechaAlta'] ?? e['fechaIngreso'] ?? e.id)).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  return fecha(a) - fecha(b) || String(a.id).localeCompare(String(b.id), 'es');
}

/** Inicio público: hero, planes, tienda, clases, entrenadores, rutinas, nutrición y contacto (mismas anclas que index.html). */
@Component({
  selector: 'app-inicio',
  imports: [NgTemplateOutlet, RouterLink, TarjetaProducto, TarjetaPlan, TarjetaClase, TarjetaEntrenador, TarjetaServicio, EstadoVacio, Contacto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    /* Hero como la referencia: cartel siempre oscuro con texto blanco sobre la foto del gimnasio (colores fijos, fuera del tema). */
    :host { display: block; margin-bottom: -3rem; }
    /* Hero de borde a borde (como .pf-hero de RDA 2): empieza debajo de la cápsula de navegación (el layout reserva su alto). */
    .pf-hero { position: relative; isolation: isolate; overflow: hidden; background-color: #0a0a0a; color: #fff;
      margin-inline: calc(50% - 50vw); min-height: 72svh; display: flex; align-items: center; justify-content: center; }
    @media (min-width: 1024px) { .pf-hero { min-height: 80vh; } }
    .pf-hero-foto { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
    /* Capa oscura degradada: el texto se lee siempre, sea cual sea la foto. */
    .pf-hero::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgb(0 0 0 / .55) 0%, rgb(0 0 0 / .7) 55%, rgb(0 0 0 / .88) 100%); }
    .pf-alterna { background: var(--color-superficie); box-shadow: 0 0 0 100vmax var(--color-superficie); clip-path: inset(0 -100vmax); }
    /* Rutinas: un nivel por tarjeta, con ícono y color de acento propios (además del texto). */
    .pf-nivel { border-top: 4px solid var(--acento); }
    .pf-nivel-icono { display: inline-grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; font-size: 1.35rem; color: var(--acento); border: 2px solid var(--acento); }
    .pf-nivel-insignia { color: var(--acento); border: 1px solid var(--acento); border-radius: 999px; padding: .1rem .6rem; font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
    .pf-nivel li { display: flex; gap: .5rem; padding: .2rem 0; }
    .pf-nivel li .bi { color: var(--acento); }
    .pf-nivel-PRI { --acento: var(--color-exito); }
    .pf-nivel-INT { --acento: var(--color-info); }
    .pf-nivel-AVA { --acento: var(--color-advertencia); }
    .pf-contacto-datos .bi { color: var(--color-enlace); font-size: 1.2rem; }
    .pf-contacto-datos li { display: flex; gap: .75rem; align-items: flex-start; padding: .5rem 0; }
    .pf-chips { position: sticky; top: 84px; z-index: 1020; display: flex; gap: .5rem; overflow-x: auto; padding: .6rem 0; margin-bottom: 1rem; background: var(--color-superficie); scrollbar-width: thin; }
    .pf-chip { flex: 0 0 auto; min-height: 44px; display: inline-flex; align-items: center; gap: .4rem; padding: .4rem 1rem; border-radius: 999px; border: 1px solid var(--color-borde); background: var(--color-fondo); color: var(--color-texto); font-weight: 500; transition: background-color .15s ease, border-color .15s ease; }
    .pf-chip:hover { border-color: var(--color-texto); }
    .pf-chip[aria-pressed='true'] { background: var(--color-accion-primaria); border-color: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-weight: 600; }
    .pf-categoria + .pf-categoria { margin-top: 3.5rem; }
    .pf-cat-titulo { display: flex; align-items: center; gap: .85rem; padding: .85rem 1rem; margin-bottom: 1.25rem; border-radius: 12px; background: var(--color-fondo); border: 1px solid var(--color-borde-suave); border-left: 6px solid var(--color-accion-primaria); }
    .pf-cat-icono { display: inline-grid; place-items: center; width: 2.75rem; height: 2.75rem; border-radius: 50%; background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-size: 1.25rem; }
    .pf-cat-titulo h3 { margin: 0; font-size: 1.35rem; font-weight: 700; text-transform: uppercase; letter-spacing: .02em; }
    @media (prefers-reduced-motion: reduce) { .pf-chip { transition: none; } }
    .pf-hero-contenido { position: relative; }
    .pf-hero h1 { color: #fff; font-family: var(--pf-fuente-display); font-weight: var(--pf-peso-display); letter-spacing: var(--pf-espaciado-titulo); line-height: 1.02; font-size: clamp(2.5rem, 8vw, 5rem); }
    /* Última palabra en amarillo con subrayado grueso (el hero siempre es oscuro: 4.5:1 o más). */
    .pf-hero .resaltado { color: var(--pf-amarillo); text-decoration: underline; text-decoration-color: var(--pf-amarillo); text-decoration-thickness: .12em; text-underline-offset: .14em; }
    .pf-hero .lead { color: #e0e0e0; font-size: clamp(1.05rem, 2.2vw, 1.3rem); line-height: 1.65; }
    .pf-hero .pf-antetitulo { color: var(--pf-amarillo); }
    .pf-hero .btn-outline-light { --bs-btn-border-width: 2px; font-weight: 700; }
    .pf-hero .btn-outline-light:hover { color: #0a0a0a; }
    .pf-hero .cartel { display: inline-block; max-width: 100%; padding: .25rem .6rem; border-radius: .5rem; background: rgba(0, 0, 0, .55); color: #fff; text-shadow: 0 1px 2px rgba(0, 0, 0, .95); }
  `,
  template: `
    <section id="inicio" class="pf-hero text-center" aria-labelledby="titulo-hero">
      <picture>
        <source type="image/webp" srcset="img/gimnasio/hero-gimnasio.webp" />
        <img src="img/gimnasio/hero-gimnasio.jpg" alt="" aria-hidden="true" class="pf-hero-foto" width="1920" height="1080" fetchpriority="high" />
      </picture>
      <div class="pf-hero-contenido container px-3 py-5">
        <p class="pf-antetitulo justify-content-center" aria-hidden="true">Gimnasio en Quito</p>
        <h1 id="titulo-hero" class="text-uppercase">Entrena.<br />Supera.<br /><span class="resaltado">Evoluciona.</span></h1>
        <p class="lead mx-auto mt-3" style="max-width: 40rem">Un gimnasio de dos pisos con tres entrenadores y rutinas creadas según tu nivel. La constancia empieza hoy.</p>
        <div class="d-flex flex-wrap justify-content-center gap-2 mt-4">
          <a routerLink="/" fragment="planes" class="btn btn-primary btn-lg">Ver planes</a>
          <a routerLink="/" fragment="tienda" class="btn btn-outline-light btn-lg">Ver tienda</a>
        </div>
        @if (identidad.datos().direccion) {<p class="small mt-4 mb-0"><span class="cartel">{{ identidad.datos().direccion }}</span></p>}
        <p id="mensaje-dinamico" class="small fw-semibold mt-2 mb-0" role="status" aria-live="polite">@if (mensajeCatalogo()) {<span class="cartel">{{ mensajeCatalogo() }}</span>}</p>
      </div>
    </section>

    <section id="planes" class="pf-seccion" aria-labelledby="titulo-planes" [attr.aria-busy]="cargando()">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Nuestros planes</p>
        <h2 id="titulo-planes">Planes</h2>
        <p>Tres planes mensuales. Todos incluyen acceso a los 2 pisos, pesas, cardio, boxeo, bailoterapia y rutina según nivel. Puedes agregar el plan al carrito sin iniciar sesión.</p>
      </header>
      @if (cargando()) {
        <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-5"></span><span class="visually-hidden">Cargando planes…</span></p>
      } @else if (planes().origen === 'error') {
        <ng-container [ngTemplateOutlet]="falla" [ngTemplateOutletContext]="{ mensaje: planes().mensaje }" />
      } @else if (!planes().datos.length) {
        <app-estado-vacio titulo="No hay planes disponibles por ahora." mensaje="Consulta los precios vigentes en recepción." icono="card-list" />
      } @else {
        <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4 pf-rejilla">
          @for (p of planes().datos; track p.id) {
            <div class="col"><app-tarjeta-plan [plan]="p" [recomendado]="p.id === recomendado()" (elegir)="elegirPlan($event)" /></div>
          }
        </div>
      }
      <p class="mt-3 text-body-secondary">Planes individuales y para 2 o 3 personas: consulta los precios vigentes en recepción.</p>
      <section class="mt-5 pt-2" aria-labelledby="titulo-como-contratar">
        <p class="pf-antetitulo" aria-hidden="true">Paso a paso</p>
        <h3 id="titulo-como-contratar" class="h2 pf-titulo-sub mb-4">Cómo elegir tu plan</h3>
        <ol class="row row-cols-1 row-cols-md-2 row-cols-lg-4 g-3 list-unstyled mb-0 pf-pasos">
          @for (paso of pasos; track paso.titulo; let i = $index) {
            <li class="col">
              <div class="pf-paso pf-tarjeta">
                <div class="pf-paso-cabeza">
                  <span class="pf-paso-numero" aria-hidden="true">{{ i + 1 }}</span>
                  <i class="bi pf-paso-icono" [class]="'bi-' + paso.icono" aria-hidden="true"></i>
                </div>
                <h4><span class="visually-hidden">Paso {{ i + 1 }}: </span>{{ paso.titulo }}</h4>
                <p>{{ paso.texto }}</p>
              </div>
            </li>
          }
        </ol>
        <div class="pf-cierre">
          <p>¿Listo para empezar? Elige el plan que va con tu ritmo.</p>
          <a routerLink="/" fragment="planes" class="btn btn-primary">Ver planes <i class="bi bi-arrow-up" aria-hidden="true"></i></a>
        </div>
      </section>
      <p class="small text-body-secondary mt-3">Horarios de atención: lunes a viernes de 06:00 a 21:00, sábado de 09:00 a 12:00, domingo cerrado.</p>
    </section>

    <section id="tienda" class="pf-seccion pf-alterna" aria-labelledby="titulo-tienda" [attr.aria-busy]="cargando()">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Tienda del gimnasio</p>
        <h2 id="titulo-tienda">Tienda</h2>
        <p>Suplementos, alimentación y ropa deportiva. Agrega al carrito sin iniciar sesión.</p>
      </header>
      @if (productos().origen === 'indexeddb') {
        <p class="alert alert-info" role="status"><i class="bi bi-info-circle-fill" aria-hidden="true"></i> {{ productos().mensaje }}</p>
      }
      @if (cargando()) {
        <p class="placeholder-glow" role="status"><span class="placeholder col-12 py-5"></span><span class="visually-hidden">Cargando productos…</span></p>
      } @else if (productos().origen === 'error') {
        <ng-container [ngTemplateOutlet]="falla" [ngTemplateOutletContext]="{ mensaje: productos().mensaje }" />
      } @else if (!productos().datos.length) {
        <app-estado-vacio titulo="No hay productos disponibles por ahora." mensaje="Vuelve pronto: estamos reponiendo la tienda." icono="bag" />
      } @else {
        <div class="pf-chips" role="group" aria-label="Filtrar la tienda por categoría">
          <button type="button" class="pf-chip" [attr.aria-pressed]="categoriaActiva() === ''" (click)="filtrarCategoria('')">
            <i class="bi bi-grid" aria-hidden="true"></i> Todas <span class="small">({{ productos().datos.length }})</span>
          </button>
          @for (g of categorias(); track g[0]) {
            <button type="button" class="pf-chip" [attr.aria-pressed]="categoriaActiva() === g[0]" (click)="filtrarCategoria(g[0])">
              <i class="bi" [class]="'bi-' + icono(g[0])" aria-hidden="true"></i> {{ g[0] }}
            </button>
          }
        </div>
        @for (g of categoriasVisibles(); track g[0]) {
          <section class="pf-categoria" [id]="ancla(g[0])" [attr.aria-labelledby]="ancla(g[0]) + '-titulo'">
            <div class="pf-cat-titulo">
              <span class="pf-cat-icono" aria-hidden="true"><i class="bi" [class]="'bi-' + icono(g[0])"></i></span>
              <div>
                <h3 [id]="ancla(g[0]) + '-titulo'">{{ g[0] }}</h3>
                <p class="small text-body-secondary mb-0">{{ g[1].length }} {{ g[1].length === 1 ? 'producto' : 'productos' }}</p>
              </div>
            </div>
            <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4">
              @for (p of g[1]; track p.id) {
                <div class="col"><app-tarjeta-producto [producto]="p" (agregar)="agregarProducto($event)" /></div>
              }
            </div>
          </section>
        }
      }
    </section>

    <section id="clases" class="pf-seccion" aria-labelledby="titulo-clases">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Entrena acompañado</p>
        <h2 id="titulo-clases">Clases</h2>
        <p>Cada clase se realiza con un entrenador. Consulta el día, la hora y el lugar antes de venir.</p>
      </header>
      @if (!cargando() && !clases().datos.length) {
        <app-estado-vacio titulo="No hay clases disponibles por ahora." icono="calendar-x" />
      } @else {
        <div class="row row-cols-1 row-cols-lg-2 g-4">
          @for (c of clases().datos; track c.id) {
            <div class="col"><app-tarjeta-clase [clase]="c" [entrenador]="entrenadorDe(c)" /></div>
          }
        </div>
      }
      <p class="pf-antetitulo mt-5" aria-hidden="true">Tu equipo</p>
      <h3 id="titulo-entrenadores" class="h2 pf-titulo-sub">Entrenadores</h3>
      <p class="text-body-secondary">Consulta con un entrenador para recibir una rutina según tu nivel.</p>
      @if (!cargando() && !entrenadores().length) {
        <app-estado-vacio titulo="No hay entrenadores disponibles por ahora." icono="people" />
      } @else {
        <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
          @for (e of entrenadores(); track e.id) {
            <div class="col"><app-tarjeta-entrenador [entrenador]="e" /></div>
          }
        </div>
      }
    </section>

    <section id="rutinas" class="pf-seccion pf-alterna" aria-labelledby="titulo-rutinas">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Según tu nivel</p>
        <h2 id="titulo-rutinas">Rutinas</h2>
        <p>Tu rutina se define según el nivel con el que entrenas. Los entrenadores la ajustan en el gimnasio y se puede cambiar cuando mejore tu condición.</p>
      </header>
      <ul class="row g-4 list-unstyled">
        @for (n of niveles(); track n.id) {
          <li class="col-12 col-md-4">
            <article class="card h-100 card-body pf-nivel" [class]="'pf-nivel-' + n.id">
              <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
                <span class="pf-nivel-icono" aria-hidden="true"><i class="bi" [class]="'bi-' + infoNivel(n).icono"></i></span>
                <span class="pf-nivel-insignia">{{ infoNivel(n).insignia }}</span>
              </div>
              <h3 class="h5">{{ n['descripcion'] || n.id }}</h3>
              <p class="small text-body-secondary">{{ detalleNivel(n) }}</p>
              @if (infoNivel(n).puntos.length) {
                <ul class="list-unstyled small mb-0">
                  @for (punto of infoNivel(n).puntos; track punto) {
                    <li><i class="bi bi-check2-circle" aria-hidden="true"></i><span>{{ punto }}</span></li>
                  }
                </ul>
              }
            </article>
          </li>
        }
      </ul>
      <div class="d-flex flex-wrap align-items-center justify-content-center gap-2 mt-4">
        @if (planesConRutina().length) {
          <span class="small fw-semibold">Incluyen rutina personalizada:</span>
          @for (nombre of planesConRutina(); track nombre) {
            <span class="pf-chip-mini"><i class="bi bi-check2" aria-hidden="true"></i> {{ nombre }}</span>
          }
        } @else {
          <span class="small">Consulta en recepción qué planes incluyen rutina personalizada.</span>
        }
        <a routerLink="/" fragment="planes" class="btn pf-btn-contorno btn-sm ms-md-2">Ver planes</a>
      </div>
      @if (servicios().length) {
        <header class="pf-encabezado mt-5 pt-3">
          <p class="pf-antetitulo" aria-hidden="true">Lo que ofrecemos</p>
          <h3 class="h2">Servicios</h3>
          <p>Dos pisos, máquinas de pesas, cardio, clases dirigidas y asesoría nutricional.</p>
        </header>
        <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
          @for (s of servicios(); track $index) {
            <div class="col"><app-tarjeta-servicio [servicio]="s" /></div>
          }
        </div>
      }
    </section>

    <section id="nutricion" class="pf-seccion" aria-labelledby="titulo-nutricion">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Asesoría profesional</p>
        <h2 id="titulo-nutricion">Nutrición</h2>
        <p>Evaluación, análisis personalizado y asesoría nutricional mediante cita.</p>
      </header>
      <p class="text-center mx-auto" style="max-width: 46rem">En Planeta Fitness la nutricionista realiza evaluación, análisis personalizado y asesoría nutricional. La asesoría nutricional tiene un precio diferente y se obtiene mediante cita.</p>
      <ul class="row row-cols-1 row-cols-md-3 g-4 list-unstyled mt-2">
        @for (s of serviciosNutricion; track s.titulo) {
          <li class="col">
            <article class="pf-tarjeta h-100 p-4">
              <span class="pf-servicio-icono mb-3" aria-hidden="true"><i class="bi" [class]="'bi-' + s.icono"></i></span>
              <h3>{{ s.titulo }}</h3>
              <p class="mb-0 text-body-secondary">{{ s.texto }}</p>
            </article>
          </li>
        }
      </ul>
      <div class="pf-nota mt-2">
        <i class="bi bi-info-circle-fill" aria-hidden="true"></i>
        <p>El precio de la asesoría nutricional se consulta en el gimnasio. No se muestra un precio fijo.</p>
      </div>
      <div class="text-center mt-4">
        <a routerLink="/cliente/nutricion" class="btn btn-primary btn-lg">Solicitar información</a>
      </div>
    </section>

    <section id="contacto" class="pf-seccion pf-alterna" aria-labelledby="titulo-contacto">
      <header class="pf-encabezado">
        <p class="pf-antetitulo" aria-hidden="true">Visítanos</p>
        <h2 id="titulo-contacto">Contacto</h2>
        <p>Planeta Fitness es un gimnasio ubicado en la Avenida San Rio de Janeiro y Panamá, en Quito, con dos pisos de entrenamiento. Puedes registrarte para asistencia, solicitar un plan, consultar con los entrenadores y recibir una rutina de acuerdo con tu nivel.</p>
      </header>
      <div class="row g-4">
        <div class="col-12 col-lg-5">
          <div class="card h-100 card-body pf-contacto-datos">
            <h3 class="h5">{{ identidad.datos().nombre }}</h3>
            <ul class="list-unstyled mb-0">
              <li><i class="bi bi-geo-alt-fill" aria-hidden="true"></i><span><strong class="d-block small text-uppercase">Dirección</strong>{{ identidad.datos().direccion }}</span></li>
              @if (identidad.datos().telefono) {
                <li><i class="bi bi-telephone-fill" aria-hidden="true"></i><span><strong class="d-block small text-uppercase">Teléfono</strong><a [attr.href]="'tel:' + identidad.datos().telefono">{{ identidad.datos().telefono }}</a></span></li>
              }
              <li><i class="bi bi-envelope-fill" aria-hidden="true"></i><span class="text-break"><strong class="d-block small text-uppercase">Correo</strong><a [attr.href]="'mailto:' + identidad.datos().correo">{{ identidad.datos().correo }}</a></span></li>
              <li><i class="bi bi-clock-fill" aria-hidden="true"></i><span><strong class="d-block small text-uppercase" id="titulo-horarios">Horarios de atención</strong>
                <span class="d-block" role="list" aria-labelledby="titulo-horarios">
                  @for (h of horarios(); track $index) {
                    <span class="d-block" role="listitem"><strong>{{ h.dia }}:</strong> {{ h.abierto === 'N' ? 'Cerrado' : (h.horaApertura || '').slice(0, 5) + ' a ' + (h.horaCierre || '').slice(0, 5) }}</span>
                  } @empty {
                    <span class="d-block" role="listitem">Lunes a viernes de 06:00 a 21:00, sábado de 09:00 a 12:00, domingo cerrado.</span>
                  }
                </span>
              </span></li>
            </ul>
          </div>
        </div>
        <div class="col-12 col-lg-7"><div class="card card-body h-100"><app-contacto /></div></div>
      </div>
    </section>

    <ng-template #falla let-mensaje="mensaje">
      <div class="alert alert-danger" role="alert">
        <p class="mb-2">{{ mensaje || 'No se pudo cargar el catálogo.' }}</p>
        <button type="button" class="btn btn-outline-secondary" (click)="cargar()"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Reintentar carga</button>
      </div>
    </ng-template>
  `,
})
export class Inicio implements OnInit {
  protected readonly catalogo = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);
  private readonly mensajes = inject(MensajesService);
  protected readonly identidad = inject(IdentidadService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly scroller = inject(ViewportScroller);

  private static readonly VACIO: ResultadoCatalogo<Registro> = { datos: [], origen: 'api', mensaje: '' };
  protected readonly cargando = signal(true);
  protected readonly productos = signal(Inicio.VACIO);
  protected readonly planes = signal(Inicio.VACIO);
  protected readonly clases = signal(Inicio.VACIO);
  private readonly entrenadoresCrudos = signal(Inicio.VACIO);
  protected readonly niveles = signal<Registro[]>([]);
  protected readonly servicios = signal<Registro[]>([]);
  protected readonly horarios = computed(() => this.identidad.datos().horarios);

  protected readonly entrenadores = computed(() => [...this.entrenadoresCrudos().datos].sort(compararEntrenadores));
  protected readonly categorias = computed<[string, Registro[]][]>(() => {
    const grupos = new Map<string, Registro[]>();
    this.productos().datos.forEach((p) => {
      const c = String(p['categoria'] ?? p['categoriaId'] ?? 'Productos');
      grupos.set(c, [...(grupos.get(c) ?? []), p]);
    });
    return [...grupos.entries()];
  });
  protected readonly categoriaActiva = signal(sessionStorage.getItem('pf_tienda_categoria') ?? '');
  protected readonly categoriasVisibles = computed(() => {
    const activa = this.categoriaActiva();
    const todas = this.categorias();
    return activa && todas.some((g) => g[0] === activa) ? todas.filter((g) => g[0] === activa) : todas;
  });
  protected readonly recomendado = computed(() => planRecomendado(this.planes().datos));
  protected readonly icono = iconoCategoria;
  protected readonly ancla = anclaCategoria;

  protected filtrarCategoria(nombre: string): void {
    this.categoriaActiva.set(nombre);
    sessionStorage.setItem('pf_tienda_categoria', nombre);
    this.scroller.scrollToAnchor('tienda');
  }

  protected readonly mensajeCatalogo = computed(() => {
    const avisos = [this.productos(), this.planes(), this.clases(), this.entrenadoresCrudos()].filter((r) => r.origen !== 'api').map((r) => r.mensaje);
    return [...new Set(avisos)].join(' ');
  });
  protected readonly planesConRutina = computed(() => this.planes().datos.filter((p) => p['incluyeRutina']).map((p) => String(p['nombre'])));

  protected readonly pasos: { titulo: string; texto: string; icono: string }[] = [
    { titulo: 'Elige tu plan', texto: 'Pulsa “Elegir plan” y se agrega al carrito.', icono: 'card-checklist' },
    { titulo: 'Agrega productos', texto: 'Puedes sumar suplementos o ropa deportiva.', icono: 'bag-plus' },
    { titulo: 'Inicia sesión', texto: 'Se pide solo al finalizar la compra.', icono: 'person-check' },
    { titulo: 'Retíralo en el gym', texto: 'Confirmas el pedido y lo recoges aquí.', icono: 'shop' },
  ];

  protected readonly serviciosNutricion: { titulo: string; texto: string; icono: string }[] = [
    { titulo: 'Evaluación nutricional', texto: 'Conoce tu punto de partida: medidas, hábitos y objetivos.', icono: 'clipboard2-pulse' },
    { titulo: 'Análisis personalizado', texto: 'Un plan de alimentación pensado para tu entrenamiento.', icono: 'graph-up-arrow' },
    { titulo: 'Asesoría mediante cita', texto: 'Seguimiento con la nutricionista en el gimnasio.', icono: 'calendar-check' },
  ];

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    const [productos, planes, clases, entrenadores, gimnasio, niveles] = await Promise.all([
      this.catalogo.productos(), this.catalogo.planes(), this.catalogo.clases(), this.catalogo.entrenadores(),
      this.catalogo.gimnasio(), this.catalogo.niveles().catch(() => [] as Registro[]),
    ]);
    this.productos.set(productos);
    this.planes.set(planes);
    this.clases.set(clases);
    this.entrenadoresCrudos.set(entrenadores);
    this.servicios.set((gimnasio['servicios'] as Registro[]) ?? []);
    this.niveles.set([...niveles].sort((a, b) => (ORDEN_NIVEL[String(a.id)] ?? 9) - (ORDEN_NIVEL[String(b.id)] ?? 9)));
    this.identidad.refrescarActualizacion();
    this.cargando.set(false);
    const errores = [productos, planes, clases, entrenadores].filter((r) => r.origen === 'error');
    if (errores.length) this.mensajes.error([...new Set(errores.map((r) => r.mensaje))].join(' '));
    // Las anclas apuntan a contenido que aparece al terminar la carga: se alinea el destino del hash después.
    const fragmento = this.ruta.snapshot.fragment;
    if (fragmento) setTimeout(() => this.scroller.scrollToAnchor(fragmento));
  }

  protected entrenadorDe(clase: Registro): Registro | null {
    return this.entrenadoresCrudos().datos.find((e) => String(e.id) === String(clase['entrenadorId'])) ?? null;
  }

  protected infoNivel(n: Registro): { icono: string; insignia: string; puntos: string[] } {
    return INFO_NIVEL[String(n.id)] ?? { icono: 'person-arms-up', insignia: 'Nivel', puntos: [] };
  }

  protected detalleNivel(n: Registro): string {
    return DETALLE_NIVEL[String(n.id)] ?? '';
  }

  protected agregarProducto(producto: Registro): void {
    if (producto['disponible'] === false || Number(producto['stock'] ?? 0) <= 0) {
      this.mensajes.error('Este producto no está disponible.');
      return;
    }
    this.carrito.agregar({ ...producto, id: String(producto.id), tipo: 'producto' } as never, 1);
    this.mensajes.exito(`${producto['nombre']} se agregó al carrito.`);
  }

  protected elegirPlan(plan: Registro): void {
    this.carrito.agregar({ id: String(plan.id), nombre: String(plan['nombre']), precio: Number(plan['precioConIva'] ?? plan['precio'] ?? 0), porcentajeIva: plan['porcentajeIva'] as number, imagen: plan['imagen'] as string, tipo: 'plan', membresiaId: String(plan.id) }, 1);
    this.mensajes.exito(Number(plan['personas']) > 1 ? `${plan['nombre']} se agregó al carrito. Tus acompañantes se registran en recepción.` : `${plan['nombre']} se agregó al carrito.`);
  }
}
