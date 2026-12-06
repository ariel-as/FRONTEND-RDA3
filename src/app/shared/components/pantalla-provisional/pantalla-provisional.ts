import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PageHeader } from '../page-header/page-header';

/** Pantalla provisional de las rutas que se migran en los bloques B, C y D. Muestra el título de la ruta. */
@Component({
  selector: 'app-pantalla-provisional',
  imports: [PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header [titulo]="titulo" />
    <p class="pf-superficie p-4"><i class="bi bi-tools" aria-hidden="true"></i> Pantalla en migración.</p>
  `,
})
export class PantallaProvisional {
  protected readonly titulo = String(inject(ActivatedRoute).snapshot.data['titulo'] ?? 'Pantalla');
}
