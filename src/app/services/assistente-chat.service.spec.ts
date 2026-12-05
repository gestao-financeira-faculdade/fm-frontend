import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError, toArray } from 'rxjs';
import { TextDecoder, TextEncoder } from 'util';

import { ErroAssistente, EventoAssistente } from '../interfaces/assistente.interface';
import { AssistenteChatService } from './assistente-chat.service';
import { AuthService } from './auth.service';
import { TokenStorageService } from './token-storage.service';

Object.assign(globalThis, { TextDecoder, TextEncoder });

const codificador = new TextEncoder();

function tokenValido(): string {
  const base64 = (dados: object) =>
    btoa(JSON.stringify(dados)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${base64({ alg: 'HS256' })}.${base64({ exp: Math.floor(Date.now() / 1000) + 3600 })}.assinatura`;
}

function respostaSse(trechos: string[]) {
  const fila = trechos.map((trecho) => codificador.encode(trecho));
  const cancel = jest.fn().mockResolvedValue(undefined);
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => ({}),
    body: {
      getReader: () => ({
        read: async () => (fila.length ? { value: fila.shift(), done: false } : { value: undefined, done: true }),
        cancel,
      }),
    },
    cancel,
  };
}

function respostaErro(status: number, corpo: object = {}, cabecalhos: Record<string, string> = {}) {
  return {
    ok: false,
    status,
    headers: { get: (nome: string) => cabecalhos[nome] ?? null },
    json: async () => corpo,
    body: null,
  };
}

describe('AssistenteChatService', () => {
  let servico: AssistenteChatService;
  let fetchMock: jest.Mock;
  let auth: { refresh: jest.Mock; encerrarSessao: jest.Mock };
  let storage: { accessToken: string | null; refreshToken: string | null };

  beforeEach(() => {
    fetchMock = jest.fn();
    Object.assign(globalThis, { fetch: fetchMock });
    auth = { refresh: jest.fn(() => of({})), encerrarSessao: jest.fn() };
    storage = { accessToken: tokenValido(), refreshToken: 'refresh' };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: TokenStorageService, useValue: storage },
      ],
    });
    servico = TestBed.inject(AssistenteChatService);
  });

  it('emite tokens em ordem e conclui no evento done', async () => {
    fetchMock.mockResolvedValue(
      respostaSse([
        'event: token\ndata: {"text":"Saldo "}\n\nevent: tok',
        'en\ndata: {"text":"de R$ 10"}\n\n:ping\n\n',
        'event: done\ndata: {}\n\n',
      ]),
    );

    const eventos = await firstValueFrom(servico.enviar('Qual o saldo?', []).pipe(toArray()));

    expect(eventos).toEqual<EventoAssistente[]>([
      { tipo: 'token', texto: 'Saldo ' },
      { tipo: 'token', texto: 'de R$ 10' },
      { tipo: 'fim' },
    ]);
    const [url, opcoes] = fetchMock.mock.calls[0];
    expect(url).toContain('/v1/assistant/chat');
    expect(opcoes.headers.Authorization).toBe(`Bearer ${storage.accessToken}`);
    expect(JSON.parse(opcoes.body)).toEqual({ message: 'Qual o saldo?', history: [] });
  });

  it('propaga o evento de erro do servidor sem perder os tokens anteriores', async () => {
    fetchMock.mockResolvedValue(
      respostaSse([
        'event: token\ndata: {"text":"Parcial"}\n\n',
        'event: error\ndata: {"code":"ASSISTANT_BUSY","message":"Assistente ocupado."}\n\n',
      ]),
    );
    const recebidos: EventoAssistente[] = [];

    const erro = await new Promise<ErroAssistente>((resolve) =>
      servico.enviar('oi', []).subscribe({ next: (e) => recebidos.push(e), error: resolve }),
    );

    expect(recebidos).toEqual([{ tipo: 'token', texto: 'Parcial' }]);
    expect(erro).toBeInstanceOf(ErroAssistente);
    expect(erro.codigo).toBe('ASSISTANT_BUSY');
    expect(erro.message).toBe('Assistente ocupado.');
  });

  it('acusa conexão interrompida quando o fluxo termina sem done', async () => {
    fetchMock.mockResolvedValue(respostaSse(['event: token\ndata: {"text":"Meio"}\n\n']));

    await expect(firstValueFrom(servico.enviar('oi', []).pipe(toArray()))).rejects.toMatchObject({
      codigo: 'CONEXAO_INTERROMPIDA',
    });
  });

  it('informa os minutos de espera quando o limite é atingido', async () => {
    fetchMock.mockResolvedValue(respostaErro(429, {}, { 'Retry-After': '150' }));

    await expect(firstValueFrom(servico.enviar('oi', []))).rejects.toMatchObject({
      codigo: 'ASSISTANT_RATE_LIMITED',
      message: 'Você atingiu o limite de perguntas. Tente novamente em 3 min.',
    });
  });

  it('não repassa o detalhe técnico de um 400', async () => {
    fetchMock.mockResolvedValue(respostaErro(400, { detail: 'history[0].role: invalid', errorCode: 'VALIDATION' }));

    await expect(firstValueFrom(servico.enviar('oi', []))).rejects.toMatchObject({
      message: 'Não foi possível enviar a pergunta. Revise o texto e tente novamente.',
    });
  });

  it('renova a sessão e repete a requisição após um 401', async () => {
    fetchMock
      .mockResolvedValueOnce(respostaErro(401))
      .mockResolvedValueOnce(respostaSse(['event: done\ndata: {}\n\n']));

    const eventos = await firstValueFrom(servico.enviar('oi', []).pipe(toArray()));

    expect(auth.refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(eventos).toEqual([{ tipo: 'fim' }]);
  });

  it('encerra a sessão quando a renovação falha', async () => {
    auth.refresh.mockReturnValue(throwError(() => new Error('refresh inválido')));
    fetchMock.mockResolvedValue(respostaErro(401));

    await expect(firstValueFrom(servico.enviar('oi', []))).rejects.toMatchObject({ codigo: 'SESSAO_EXPIRADA' });
    expect(auth.encerrarSessao).toHaveBeenCalledWith(true);
  });

  it('traduz falha de rede em mensagem amigável', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(firstValueFrom(servico.enviar('oi', []))).rejects.toMatchObject({ codigo: 'FALHA_REDE' });
  });

  it('aborta a requisição ao cancelar a assinatura', async () => {
    let sinal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, opcoes: RequestInit) => {
      sinal = opcoes.signal ?? undefined;
      return new Promise(() => undefined);
    });
    const erro = jest.fn();

    const assinatura = servico.enviar('oi', []).subscribe({ error: erro });
    await Promise.resolve();
    await Promise.resolve();
    assinatura.unsubscribe();

    expect(sinal?.aborted).toBe(true);
    expect(erro).not.toHaveBeenCalled();
  });
});
