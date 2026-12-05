import { SseParser } from './sse-parser.util';

describe('SseParser', () => {
  it('monta eventos que chegam quebrados em vários pedaços', () => {
    const parser = new SseParser();

    expect(parser.alimentar('event:tok')).toEqual([]);
    expect(parser.alimentar('en\ndata:{"text":"Ol')).toEqual([]);
    expect(parser.alimentar('á"}\n\nevent:done\ndata:{}\n\n')).toEqual([
      { evento: 'token', dados: '{"text":"Olá"}' },
      { evento: 'done', dados: '{}' },
    ]);
  });

  it('ignora comentários de heartbeat e aceita CRLF e várias linhas de dados', () => {
    const parser = new SseParser();

    const eventos = parser.alimentar(':ping\r\n\r\nevent: error\r\ndata: linha 1\r\ndata: linha 2\r\n\r\n');

    expect(eventos).toEqual([{ evento: 'error', dados: 'linha 1\nlinha 2' }]);
  });
});
