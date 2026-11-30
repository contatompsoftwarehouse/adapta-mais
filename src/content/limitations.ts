export interface Limitation {
  readonly title: string;
  readonly text: string;
}

export const LIMITATIONS: readonly Limitation[] = [
  {
    title: "Não substitui avaliação profissional",
    text: "O Adapta+ não faz diagnóstico e não substitui o Plano Educacional Individualizado (PEI), a avaliação de um psicopedagogo nem o acompanhamento de um profissional de educação especial. Use-o como apoio ao planejamento do professor.",
  },
  {
    title: "Os perfis são regras gerais",
    text: "Cada perfil reúne orientações comuns para dislexia, TDAH e autismo. Alunos com o mesmo diagnóstico têm necessidades diferentes, e a atividade pode precisar de ajustes individuais.",
  },
  {
    title: "A IA pode errar",
    text: "O texto adaptado pode omitir informações, mudar o sentido de uma questão ou deixar uma instrução ambígua. Confira o texto, as questões e as alternativas antes de entregar ao aluno.",
  },
  {
    title: "Cobertura limitada",
    text: "Hoje existem três perfis. Outras necessidades, como deficiência visual, auditiva ou intelectual, não têm regras próprias e exigem adaptações que este sistema não faz.",
  },
  {
    title: "Importação de PDF e Word",
    text: "Você pode importar PDF com texto selecionável e Word (.docx) de até 4 MB. PDFs podem ter até 30 páginas. Revise a ordem de leitura, as tabelas e os marcadores de imagens, gráficos e fórmulas. Para adaptação, mantenha o texto em até 15.000 caracteres.",
  },
  {
    title: "A formatação visual é uma sugestão",
    text: "Fonte, espaçamento e cor de fundo seguem boas práticas gerais. Cada aluno pode preferir outra combinação: pergunte a ele ou à família o que funciona melhor.",
  },
  {
    title: "Depende de um serviço externo",
    text: "A adaptação usa serviços de IA externos, que podem ficar lentos, indisponíveis ou atingir o limite de uso. Nesses casos, tente novamente ou use a opção “Só formatar” para manter a linguagem original.",
  },
];
