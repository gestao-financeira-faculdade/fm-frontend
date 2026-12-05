import DOMPurify from 'dompurify';
import { marked } from 'marked';

const TAGS_PERMITIDAS = [
  'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
];

export function completarMarkdownParcial(texto: string): string {
  let resultado = texto;
  if ((resultado.match(/```/g) ?? []).length % 2 === 1) {
    resultado += '\n```';
  }
  const semBlocos = resultado.replace(/```[\s\S]*?```/g, '');
  if ((semBlocos.match(/\*\*/g) ?? []).length % 2 === 1) {
    resultado += '**';
  }
  return resultado;
}

export function markdownParaHtml(texto: string, parcial = false): string {
  if (!texto) return '';
  const fonte = parcial ? completarMarkdownParcial(texto) : texto;
  const html = marked.parse(fonte, { async: false, gfm: true, breaks: true });
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGS_PERMITIDAS, ALLOWED_ATTR: [] });
}
