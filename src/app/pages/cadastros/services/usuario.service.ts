import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { UsuarioResumo } from '../../../interfaces/auth.interface';
import { PagedResult, TAMANHO_MAXIMO_PAGINA } from '../../../interfaces/paged-result.interface';
import { UsuarioRequest } from '../interfaces/usuario.interface';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/v1/users`;

  listar(): Observable<UsuarioResumo[]> {
    return this.http
      .get<PagedResult<UsuarioResumo>>(this.url, { params: { page: 0, size: TAMANHO_MAXIMO_PAGINA } })
      .pipe(map((pagina) => pagina.items));
  }

  criar(usuario: UsuarioRequest): Observable<UsuarioResumo> {
    return this.http.post<UsuarioResumo>(this.url, usuario);
  }
}
