import type { LearningProfile } from "../domain/learning-profile";

export const autismProfile: LearningProfile = {
  id: "autism",
  label: "Autismo (TEA)",
  description: "Usa linguagem literal, previsível e com expectativas explícitas.",
  content: {
    highlightKeywords: false,
    guidelines: [
      "Use linguagem literal, clara e objetiva.",
      "Diga exatamente o que se espera como resposta (por exemplo: 'Escreva uma frase.').",
      "Mantenha uma estrutura previsível: todas as questões seguem o mesmo formato.",
      "Mantenha exemplos resolvidos apenas quando já existirem no original. Nunca resolva a questão do aluno.",
      "Explicite o formato da resposta quando já indicado no original. Não crie exigências novas.",
      "Explique o contexto com linguagem concreta, preservando situações hipotéticas que façam parte da avaliação.",
    ],
    avoid: [
      "Metáforas, ironia, sarcasmo e expressões figuradas.",
      "Perguntas ambíguas ou com mais de uma interpretação possível.",
      "Instruções implícitas que dependam de 'ler nas entrelinhas'.",
      "Mudanças de formato entre as questões.",
    ],
  },
  visual: {
    fontFamily: "Arial",
    fontSizePt: 12,
    lineSpacing: 1.5,
    backgroundHex: "#FFFFFF",
    textHex: "#222222",
    alignment: "left",
  },
  references: [
    "DUA - Desenho Universal para a Aprendizagem (CAST)",
    "Lei Brasileira de Inclusão (Lei nº 13.146/2015)",
    "Lei Berenice Piana (Lei nº 12.764/2012)",
  ],
};
