import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClient } from './api-client';
import { DatosRegistro, RespuestaAuth } from '../models/sesion.models';

/** Llamadas de sesion.model.js (la lógica de sesión vive en SesionService). */
@Injectable({ providedIn: 'root' })
export class SesionApi {
  private readonly api = inject(ApiClient);

  login = (correo: string, contrasena: string): Observable<RespuestaAuth> =>
    this.api.post<RespuestaAuth>('/auth/login', { correo, contrasena });

  register = (datos: DatosRegistro): Observable<RespuestaAuth> =>
    this.api.post<RespuestaAuth>('/auth/register', {
      cedula: datos.cedula,
      nombre: datos.nombre,
      apellido: datos.apellido,
      correo: datos.correo,
      telefono: datos.telefono,
      nivelId: datos.nivelId || datos.nivel,
      contrasena: datos.contrasena,
    });

  me = (): Observable<RespuestaAuth> => this.api.get<RespuestaAuth>('/auth/me', { requiereSesion: true });
}
