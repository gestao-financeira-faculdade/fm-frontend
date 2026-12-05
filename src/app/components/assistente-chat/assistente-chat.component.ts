import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { NOME_ASSISTENTE, SUGESTOES_ASSISTENTE, SugestaoPergunta } from '../../constants/assistente.constants';
import { ErroAssistente, MensagemChat, TurnoConversa } from '../../interfaces/assistente.interface';
import { AssistenteChatService } from '../../services/assistente-chat.service';
import { AuthService } from '../../services/auth.service';

const DISTANCIA_PARA_ROLAR_PX = 96;

@Component({
  selector: 'app-assistente-chat',
  standalone: false,
  templateUrl: './assistente-chat.component.html',
  styleUrl: './assistente-chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistenteChatComponent implements OnInit {
  private readonly servico = inject(AssistenteChatService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly areaMensagens = viewChild<ElementRef<HTMLElement>>('areaMensagens');
  private readonly campoPergunta = viewChild<ElementRef<HTMLTextAreaElement>>('campoPergunta');

  private assinatura: Subscription | null = null;
  private proximoId = 1;
  private seguirFim = true;
  private rolagemAgendada = false;

  readonly nome = NOME_ASSISTENTE;
  readonly disponivel = signal(false);
  readonly limiteCaracteres = signal(2000);
  readonly aberto = signal(false);
  readonly mensagens = signal<MensagemChat[]>([]);
  readonly rascunho = signal('');
  readonly transmitindo = signal(false);

  readonly aguardandoPrimeiroToken = computed(() => {
    const ultima = this.mensagens().at(-1);
    return ultima?.papel === 'ASSISTANT' && ultima.estado === 'transmitindo' && !ultima.texto;
  });
  readonly podeEnviar = computed(() => {
    const texto = this.rascunho().trim();
    return !this.transmitindo() && texto.length > 0 && texto.length <= this.limiteCaracteres();
  });
  readonly sugestoes = computed<readonly SugestaoPergunta[]>(() =>
    SUGESTOES_ASSISTENTE.filter((sugestao) => this.auth.temPermissao(sugestao.perfis)),
  );

  constructor() {
    effect(() => {
      this.mensagens();
      this.agendarRolagem();
    });
    this.destroyRef.onDestroy(() => this.assinatura?.unsubscribe());
  }

  ngOnInit(): void {
    this.servico
      .status()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (status) => {
          this.disponivel.set(status.available);
          this.limiteCaracteres.set(status.maxMessageChars);
        },
        error: () => this.disponivel.set(false),
      });
  }

  abrir(): void {
    this.aberto.set(true);
  }

  aoMostrar(): void {
    this.seguirFim = true;
    this.agendarRolagem();
    this.campoPergunta()?.nativeElement.focus();
  }

  aoDigitar(evento: KeyboardEvent): void {
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing) {
      evento.preventDefault();
      this.enviar();
    }
  }

  aoRolar(): void {
    const area = this.areaMensagens()?.nativeElement;
    if (!area) return;
    this.seguirFim = area.scrollHeight - area.scrollTop - area.clientHeight < DISTANCIA_PARA_ROLAR_PX;
  }

  usarSugestao(sugestao: SugestaoPergunta): void {
    this.enviar(sugestao.pergunta);
  }

  enviar(texto = this.rascunho()): void {
    const pergunta = texto.trim();
    if (!pergunta || this.transmitindo() || pergunta.length > this.limiteCaracteres()) return;

    const historico = this.historicoConcluido();
    const idResposta = this.proximoId + 1;
    this.mensagens.update((lista) => [
      ...lista,
      { id: this.proximoId, papel: 'USER', texto: pergunta, estado: 'concluida' },
      { id: idResposta, papel: 'ASSISTANT', texto: '', estado: 'transmitindo' },
    ]);
    this.proximoId += 2;
    this.rascunho.set('');
    this.seguirFim = true;
    this.transmitindo.set(true);

    this.assinatura = this.servico.enviar(pergunta, historico).subscribe({
      next: (evento) => {
        if (evento.tipo === 'token') {
          this.atualizarResposta(idResposta, (msg) => ({ ...msg, texto: msg.texto + evento.texto }));
        }
      },
      complete: () => this.finalizar(idResposta, (msg) => ({ ...msg, estado: 'concluida' })),
      error: (erro: ErroAssistente) =>
        this.finalizar(idResposta, (msg) => ({ ...msg, estado: 'erro', erro: erro.message })),
    });
  }

  parar(): void {
    const ultima = this.mensagens().at(-1);
    this.assinatura?.unsubscribe();
    if (ultima?.estado === 'transmitindo') {
      this.finalizar(ultima.id, (msg) => ({ ...msg, estado: 'interrompida' }));
    }
  }

  tentarNovamente(mensagem: MensagemChat): void {
    const lista = this.mensagens();
    const indice = lista.findIndex((m) => m.id === mensagem.id);
    const pergunta = lista[indice - 1];
    if (indice < 1 || pergunta.papel !== 'USER' || this.transmitindo()) return;
    this.mensagens.set(lista.slice(0, indice - 1));
    this.enviar(pergunta.texto);
  }

  limparConversa(): void {
    this.parar();
    this.mensagens.set([]);
    this.campoPergunta()?.nativeElement.focus();
  }

  private historicoConcluido(): TurnoConversa[] {
    const lista = this.mensagens();
    const turnos: TurnoConversa[] = [];
    for (let i = 0; i + 1 < lista.length; i++) {
      const pergunta = lista[i];
      const resposta = lista[i + 1];
      if (pergunta.papel === 'USER' && resposta.papel === 'ASSISTANT' && resposta.estado === 'concluida' && resposta.texto) {
        turnos.push({ role: 'USER', content: pergunta.texto }, { role: 'ASSISTANT', content: resposta.texto });
        i++;
      }
    }
    return turnos;
  }

  private finalizar(id: number, alterar: (mensagem: MensagemChat) => MensagemChat): void {
    this.atualizarResposta(id, alterar);
    this.transmitindo.set(false);
    this.assinatura = null;
  }

  private atualizarResposta(id: number, alterar: (mensagem: MensagemChat) => MensagemChat): void {
    this.mensagens.update((lista) => lista.map((msg) => (msg.id === id ? alterar(msg) : msg)));
  }

  private agendarRolagem(): void {
    if (!this.seguirFim || this.rolagemAgendada) return;
    this.rolagemAgendada = true;
    requestAnimationFrame(() => {
      this.rolagemAgendada = false;
      const area = this.areaMensagens()?.nativeElement;
      area?.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });
    });
  }
}
