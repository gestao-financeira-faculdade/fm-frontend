import { completarMarkdownParcial, markdownParaHtml } from './markdown.util';

describe('markdown.util', () => {
  it('renderiza negrito, listas e tabelas', () => {
    const html = markdownParaHtml('**Saldo**: R$ 10\n\n- a\n- b\n\n| Conta | Saldo |\n|---|---|\n| Caixa | 10 |');

    expect(html).toContain('<strong>Saldo</strong>');
    expect(html).toContain('<li>a</li>');
    expect(html).toContain('<table>');
    expect(html).toContain('<td>Caixa</td>');
  });

  it('remove HTML perigoso, links e atributos', () => {
    const html = markdownParaHtml('<img src=x onerror="alert(1)"><script>alert(2)</script>[clique](javascript:alert(3))');

    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('clique');
  });

  it('fecha negrito e bloco de código abertos durante o streaming', () => {
    expect(completarMarkdownParcial('Total **R$ 1.0')).toBe('Total **R$ 1.0**');
    expect(completarMarkdownParcial('```\nlinha')).toBe('```\nlinha\n```');
    expect(markdownParaHtml('Total **R$ 1.0', true)).toContain('<strong>R$ 1.0</strong>');
    expect(markdownParaHtml('Total **R$ 1.0', false)).not.toContain('<strong>');
  });
});
