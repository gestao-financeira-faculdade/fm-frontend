import { Pipe, PipeTransform } from '@angular/core';

import { markdownParaHtml } from '../utils/markdown.util';

@Pipe({ name: 'markdown', standalone: false })
export class MarkdownPipe implements PipeTransform {
  transform(texto: string | null | undefined, parcial = false): string {
    return markdownParaHtml(texto ?? '', parcial);
  }
}
