import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { jwtDecode } from 'jwt-decode';
import { firstValueFrom, Observable, Subscriber } from 'rxjs';

import { environment } from '../../environments/environment';
import { NOME_ASSISTENTE } from '../constants/assistente.constants';
import { semToastDeErro } from '../interceptors/http-context.tokens';
import {
  ErroAssistente,
  EventoAssistente,
  StatusAssistente,
  TurnoConversa,
} from '../interfaces/assistente.interface';
import { SseParser } from '../utils/sse-parser.util';
import { AuthService } from './auth.service';
import { TokenStorageService } from './token-storage.service';

const MARGEM_EXPIRACAO_MS = 30_000;

const MENSAGENS_POR_STATUS: Record<number, string> = {
  400: 'Não foi possível enviar a pergunta. Revise o texto e tente novamente.',
  403: `Seu perfil não tem acesso à ${NOME_ASSISTENTE}.`,
  503: `A ${NOME_ASSISTENTE} está indisponível no momento.`,
};

@Injectable({ providedIn: 'root' })
export class AssistenteChatService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly storage = inject(TokenStorageService);

  private readonly url = `${environment.apiUrl}/v1/assistant`;

  status(): Observable<StatusAssistente> {
    return this.http.get<StatusAssistente>(`${this.url}/status`, { context: semToastDeErro() });
  }

  enviar(mensagem: string, historico: TurnoConversa[]): Observable<EventoAssistente> {
    return new Observable<EventoAssistente>((assinante) => {
      const controle = new AbortController();
      this.transmitir({ message: mensagem, history: historico }, controle.signal, assinante).catch((erro: unknown) => {
        if (!controle.signal.aborted) assinante.error(normalizarErro(erro));
      });
      return () => controle.abort();
    });
  }

  private async transmitir(
    corpo: { message: string; history: TurnoConversa[] },
    sinal: AbortSignal,
    assinante: Subscriber<EventoAssistente>,
  ): Promise<void> {
    await this.renovarSeExpirando();
    let resposta = await this.requisitar(corpo, sinal);
    if (resposta.status === 401 && this.storage.refreshToken) {
      await this.renovarSessao();
      resposta = await this.requisitar(corpo, sinal);
    }
    if (!resposta.ok) throw await erroDaResposta(resposta);
    if (!resposta.body) throw new ErroAssistente('SEM_CORPO', 'O servidor não enviou a resposta.');

    const leitor = resposta.body.getReader();
    const decodificador = new TextDecoder();
    const parser = new SseParser();
    try {
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        for (const evento of parser.alimentar(decodificador.decode(value, { stream: true }))) {
          if (evento.evento === 'token') {
            const texto = (JSON.parse(evento.dados) as { text?: string }).text ?? '';
            if (texto) assinante.next({ tipo: 'token', texto });
          } else if (evento.evento === 'error') {
            const dados = JSON.parse(evento.dados) as { code?: string; message?: string };
            throw new ErroAssistente(
              dados.code ?? 'ASSISTANT_FAILURE',
              dados.message ?? 'Não foi possível concluir a resposta. Tente novamente.',
            );
          } else if (evento.evento === 'done') {
            assinante.next({ tipo: 'fim' });
            assinante.complete();
            return;
          }
        }
      }
    } finally {
      void leitor.cancel().catch(() => undefined);
    }
    throw new ErroAssistente(
      'CONEXAO_INTERROMPIDA',
      'A conexão caiu antes do fim da resposta. O texto acima pode estar incompleto.',
    );
  }

  private requisitar(corpo: unknown, sinal: AbortSignal): Promise<Response> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/problem+json',
      'ngsw-bypass': 'true',
    };
    const token = this.storage.accessToken;
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return fetch(`${this.url}/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(corpo),
      signal: sinal,
      cache: 'no-store',
    });
  }

  private async renovarSeExpirando(): Promise<void> {
    const token = this.storage.accessToken;
    if (!this.storage.refreshToken) return;
    if (token && !expiraEmBreve(token)) return;
    await this.renovarSessao();
  }

  private async renovarSessao(): Promise<void> {
    try {
      await firstValueFrom(this.auth.refresh());
    } catch {
      this.auth.encerrarSessao(true);
      throw new ErroAssistente('SESSAO_EXPIRADA', 'Sua sessão expirou. Faça login novamente.');
    }
  }
}

function expiraEmBreve(token: string): boolean {
  try {
    const { exp } = jwtDecode<{ exp?: number }>(token);
    return !exp || exp * 1000 - Date.now() < MARGEM_EXPIRACAO_MS;
  } catch {
    return true;
  }
}

async function erroDaResposta(resposta: Response): Promise<ErroAssistente> {
  let problema: { detail?: string; errorCode?: string } = {};
  try {
    problema = (await resposta.json()) as typeof problema;
  } catch {
    problema = {};
  }
  if (resposta.status === 429) {
    const segundos = Number(resposta.headers.get('Retry-After'));
    const minutos = Number.isFinite(segundos) && segundos > 0 ? Math.ceil(segundos / 60) : null;
    const quando = minutos ? ` Tente novamente em ${minutos} min.` : ' Tente novamente em alguns minutos.';
    return new ErroAssistente('ASSISTANT_RATE_LIMITED', `Você atingiu o limite de perguntas.${quando}`);
  }
  const detalhe = resposta.status === 400 ? undefined : problema.detail;
  const mensagem =
    detalhe ??
    MENSAGENS_POR_STATUS[resposta.status] ??
    `Não foi possível falar com a ${NOME_ASSISTENTE} agora. Tente novamente.`;
  return new ErroAssistente(problema.errorCode ?? `HTTP_${resposta.status}`, mensagem);
}

function normalizarErro(erro: unknown): ErroAssistente {
  if (erro instanceof ErroAssistente) return erro;
  return new ErroAssistente(
    'FALHA_REDE',
    `Não foi possível conectar à ${NOME_ASSISTENTE}. Verifique sua conexão e tente novamente.`,
  );
}
