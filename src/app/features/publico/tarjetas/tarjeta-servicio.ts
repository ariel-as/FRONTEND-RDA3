import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Registro } from '../../../core/models/dominio.models';

/** Ícono y sección del inicio de cada servicio según su nombre (nutrición, rutinas, pesas…). */
export function destinoServicio(nombre: string): { icono: string; fragmento: string } {
  const n = nombre.toLocaleLowerCase('es');
  if (n.includes('nutri')) return { icono: 'apple', fragmento: 'nutricion' };
  if (n.includes('rutina')) return { icono: 'clipboard-check', fragmento: 'rutinas' };
  if (n.includes('pesa') || n.includes('máquina') || n.includes('maquina')) return { icono: 'trophy', fragmento: 'planes' };
  return { icono: 'activity', fragmento: 'clases' };
}

/** Tarjeta de servicio del gimnasio (pesas, cardio, boxeo…): ícono sobre la imagen, capa al pasar el puntero y «Ver más». */
@Component({
  selector: 'app-tarjeta-servicio',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pf-servicio { overflow: hidden; transition: box-shadow .2s ease, transform .2s ease; }
    .pf-servicio:hover { box-shadow: 0 10px 24px rgb(0 0 0 / .18); transform: translateY(-2px); }
    .marco { position: relative; aspect-ratio: 4 / 3; overflow: hidden; }
    .marco img { width: 100%; height: 100%; object-fit: cover; transition: transform .35s ease; }
    .marco::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 40%, rgb(0 0 0 / .65)); opacity: .55; transition: opacity .25s ease; }
    .pf-servicio:hover .marco img { transform: scale(1.05); }
    .pf-servicio:hover .marco::after { opacity: 1; }
    .icono { position: absolute; left: 1rem; bottom: 1rem; z-index: 1; display: inline-grid; place-items: center; width: 3rem; height: 3rem; border-radius: 50%; background: var(--color-accion-primaria); color: var(--color-texto-sobre-accion); font-size: 1.3rem; }
    @media (prefers-reduced-motion: reduce) { .pf-servicio, .marco img, .marco::after { transition: none; } .pf-servicio:hover { transform: none; } .pf-servicio:hover .marco img { transform: none; } }
  `,
  template: `
    <article class="card h-100 pf-servicio">
      <div class="marco">
        <img [src]="servicio()['imagen']" [alt]="nombre() + ' en Planeta Fitness'" loading="lazy" width="600" height="450" />
        <span class="icono" aria-hidden="true"><i class="bi" [class]="'bi-' + destino().icono"></i></span>
      </div>
      <div class="card-body d-flex flex-column">
        <h3 class="h5">{{ nombre() }}</h3>
        <p class="small flex-grow-1">{{ servicio()['descripcion'] }}</p>
        <a routerLink="/" [fragment]="destino().fragmento" class="fw-semibold align-self-start" [attr.aria-label]="'Ver más sobre ' + nombre()">Ver más <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
      </div>
    </article>
  `,
})
export class TarjetaServicio {
  readonly servicio = input.required<Registro>();
  protected readonly nombre = computed(() => String(this.servicio()['nombre'] ?? ''));
  protected readonly destino = computed(() => destinoServicio(this.nombre()));
}
