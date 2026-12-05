import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';

import { ErroAssistente, EventoAssistente, TurnoConversa } from '../../interfaces/assistente.interface';
import { AssistenteChatService } from '../../services/assistente-chat.service';
import { AuthService } from '../../services/auth.service';
import { AssistenteChatComponent } from './assistente-chat.component';

describe('AssistenteChatComponent', () => {
  let componente: AssistenteChatComponent;
  let fluxos: Subject<EventoAssistente>[];
  let historicos: TurnoConversa[][];

  beforeEach(() => {
    fluxos = [];
    historicos = [];
    const servico = {
      status: () => of({ available: true, maxMessageChars: 50 }),
      enviar: (_mensagem: string, historico: TurnoConversa[]) => {
        historicos.push(historico);
        const fluxo = new Subject<EventoAssistente>();
        fluxos.push(fluxo);
        return fluxo.asObservable();
      },
    };

    TestBed.configureTestingModule({
      declarations: [AssistenteChatComponent],
      providers: [
        { provide: AssistenteChatService, useValue: servico },
        { provide: AuthService, useValue: { temPermissao: () => true } },
      ],
    }).overrideTemplate(AssistenteChatComponent, '');
    componente = TestBed.createComponent(AssistenteChatComponent).componentInstance;
    componente.ngOnInit();
  });

  it('acumula os tokens na resposta e libera o envio ao concluir', () => {
    componente.rascunho.set('  Qual o saldo?  ');
    componente.enviar();

    expect(componente.rascunho()).toBe('');
    expect(componente.aguardandoPrimeiroToken()).toBe(true);

    fluxos[0].next({ tipo: 'token', texto: 'Saldo ' });
    fluxos[0].next({ tipo: 'token', texto: 'de R$ 10' });
    expect(componente.aguardandoPrimeiroToken()).toBe(false);
    fluxos[0].next({ tipo: 'fim' });
    fluxos[0].complete();

    const [pergunta, resposta] = componente.mensagens();
    expect(pergunta).toMatchObject({ papel: 'USER', texto: 'Qual o saldo?' });
    expect(resposta).toMatchObject({ papel: 'ASSISTANT', texto: 'Saldo de R$ 10', estado: 'concluida' });
    expect(componente.transmitindo()).toBe(false);
  });

  it('envia como histórico apenas os pares concluídos', () => {
    componente.enviar('primeira');
    fluxos[0].next({ tipo: 'token', texto: 'ok' });
    fluxos[0].complete();
    componente.enviar('segunda');
    fluxos[1].error(new ErroAssistente('ASSISTANT_BUSY', 'Ocupado.'));
    componente.enviar('terceira');

    expect(historicos[2]).toEqual([
      { role: 'USER', content: 'primeira' },
      { role: 'ASSISTANT', content: 'ok' },
    ]);
  });

  it('interrompe a transmissão ao parar e mantém o texto parcial', () => {
    componente.enviar('pergunta');
    fluxos[0].next({ tipo: 'token', texto: 'Parcial' });

    componente.parar();

    expect(fluxos[0].observed).toBe(false);
    expect(componente.mensagens()[1]).toMatchObject({ texto: 'Parcial', estado: 'interrompida' });
    expect(componente.transmitindo()).toBe(false);
  });

  it('mostra o erro e permite tentar de novo a mesma pergunta', () => {
    componente.enviar('pergunta');
    fluxos[0].error(new ErroAssistente('ASSISTANT_BUSY', 'Ocupado.'));
    const resposta = componente.mensagens()[1];
    expect(resposta).toMatchObject({ estado: 'erro', erro: 'Ocupado.' });

    componente.tentarNovamente(resposta);

    expect(fluxos).toHaveLength(2);
    expect(componente.mensagens().map((m) => m.texto)).toEqual(['pergunta', '']);
  });

  it('ignora pergunta vazia, acima do limite ou durante transmissão', () => {
    componente.enviar('   ');
    componente.enviar('x'.repeat(51));
    expect(fluxos).toHaveLength(0);

    componente.enviar('válida');
    componente.enviar('outra');
    expect(fluxos).toHaveLength(1);
  });

  it('envia com Enter e quebra linha com Shift+Enter', () => {
    componente.rascunho.set('pergunta');
    componente.aoDigitar(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }));
    expect(fluxos).toHaveLength(0);

    const evento = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    componente.aoDigitar(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(fluxos).toHaveLength(1);
  });
});
