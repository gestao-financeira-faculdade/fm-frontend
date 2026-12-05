import { Role } from '../enums/role.enum';

export const NOME_ASSISTENTE = 'Clara';

export interface SugestaoPergunta {
  rotulo: string;
  pergunta: string;
  perfis?: readonly Role[];
}

export const SUGESTOES_ASSISTENTE: readonly SugestaoPergunta[] = [
  { rotulo: 'Resumo do caixa', pergunta: 'Como está o caixa hoje e o que vence nesta semana?' },
  { rotulo: 'Recebíveis vencidos', pergunta: 'Quais clientes concentram os recebíveis vencidos?' },
  {
    rotulo: 'Despesas do mês',
    pergunta: 'Compare as despesas por categoria deste mês com as do mês passado.',
  },
  { rotulo: 'Anomalias', pergunta: 'Tem algum lançamento fora do padrão ou duplicado neste mês?' },
  { rotulo: 'Notas fiscais pendentes', pergunta: 'Quais contas a pagar em aberto ainda estão sem nota fiscal?' },
  { rotulo: 'Risco de caixa', pergunta: 'Explique a última simulação de risco em linguagem simples.' },
  {
    rotulo: 'Auditoria da semana',
    pergunta: 'Resuma a atividade de auditoria dos últimos 7 dias.',
    perfis: [Role.ADMIN, Role.AUDITOR],
  },
];
