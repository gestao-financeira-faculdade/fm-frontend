export type PapelMensagem = 'USER' | 'ASSISTANT';

export interface TurnoConversa {
  role: PapelMensagem;
  content: string;
}

export interface StatusAssistente {
  available: boolean;
  maxMessageChars: number;
}

export type EventoAssistente = { tipo: 'token'; texto: string } | { tipo: 'fim' };

export type EstadoMensagem = 'transmitindo' | 'concluida' | 'interrompida' | 'erro';

export interface MensagemChat {
  id: number;
  papel: PapelMensagem;
  texto: string;
  estado: EstadoMensagem;
  erro?: string;
}

export class ErroAssistente extends Error {
  constructor(
    readonly codigo: string,
    message: string,
  ) {
    super(message);
    this.name = 'ErroAssistente';
  }
}
