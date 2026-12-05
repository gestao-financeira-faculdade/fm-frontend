export interface EventoSse {
  evento: string;
  dados: string;
}

const SEPARADOR_EVENTOS = /\r\n\r\n|\n\n|\r\r/;
const SEPARADOR_LINHAS = /\r\n|\n|\r/;

export class SseParser {
  private buffer = '';

  alimentar(trecho: string): EventoSse[] {
    this.buffer += trecho;
    const blocos = this.buffer.split(SEPARADOR_EVENTOS);
    this.buffer = blocos.pop() ?? '';
    return blocos.map(lerBloco).filter((evento): evento is EventoSse => evento !== null);
  }
}

function lerBloco(bloco: string): EventoSse | null {
  let evento = 'message';
  const dados: string[] = [];
  for (const linha of bloco.split(SEPARADOR_LINHAS)) {
    if (!linha || linha.startsWith(':')) continue;
    const separador = linha.indexOf(':');
    const campo = separador === -1 ? linha : linha.slice(0, separador);
    let valor = separador === -1 ? '' : linha.slice(separador + 1);
    if (valor.startsWith(' ')) valor = valor.slice(1);
    if (campo === 'event') evento = valor;
    else if (campo === 'data') dados.push(valor);
  }
  return dados.length ? { evento, dados: dados.join('\n') } : null;
}
