import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { PagedResult, TAMANHO_MAXIMO_PAGINA } from '../../../interfaces/paged-result.interface';
import { Contraparte, ContrapartePatch, ContraparteRequest } from '../interfaces/contraparte.interface';

@Injectable({ providedIn: 'root' })
export class ContraparteService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/v1/counterparties`;

  /** As listas de cadastro são paginadas no backend; telas e selects carregam uma página com todos os ativos. */
  listar(incluirInativos = false): Observable<Contraparte[]> {
    return this.http
      .get<PagedResult<Contraparte>>(this.url, {
        params: { page: 0, size: TAMANHO_MAXIMO_PAGINA, ...(incluirInativos ? { includeInactive: true } : {}) },
      })
      .pipe(map((pagina) => pagina.items));
  }

  buscar(id: string): Observable<Contraparte> {
    return this.http.get<Contraparte>(`${this.url}/${id}`);
  }

  criar(contraparte: ContraparteRequest): Observable<Contraparte> {
    return this.http.post<Contraparte>(this.url, contraparte);
  }

  atualizar(id: string, alteracao: ContrapartePatch): Observable<Contraparte> {
    return this.http.patch<Contraparte>(`${this.url}/${id}`, alteracao);
  }

  desativar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
