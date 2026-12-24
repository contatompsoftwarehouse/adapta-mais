// Sinais de revisão. Não substituem a conferência do professor.
const identifiers = [
  /[\w.+-]{1,64}@[\w.-]+\.[a-z]{2,}/i,
  /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/,
  /\bcpf\s*:?\s*\d{11}\b/i,
  /\(\d{2}\)\s*9?\d{4}-\d{4}\b/,
];

export function privacyWarning(text: string) {
  return identifiers.some((pattern) => pattern.test(text))
    ? "Possível e-mail, CPF ou telefone no texto. Remova esses dados antes de usar a IA ou escolha Só formatar."
    : undefined;
}
