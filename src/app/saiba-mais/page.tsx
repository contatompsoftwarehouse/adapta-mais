import type { Metadata } from "next";
import { ExternalLink } from "@/components/ExternalLink";
import { LIMITATIONS } from "@/content/limitations";
import { REFERENCE_GROUPS } from "@/content/references";
import styles from "./page.module.css";

const privacyContact = process.env.NEXT_PUBLIC_PRIVACY_CONTACT?.trim();

export const metadata: Metadata = {
  title: "Saiba mais",
  description:
    "Como o Adapta+ funciona, suas limitações e os documentos oficiais que o inspiram.",
};

const SECTIONS = [
  { id: "como-funciona", label: "Como funciona" },
  { id: "limitacoes", label: "Limitações" },
  { id: "privacidade", label: "Privacidade e dados" },
  { id: "acessibilidade", label: "Acessibilidade" },
  { id: "referencias", label: "Documentos oficiais" },
] as const;

export default function LearnMorePage() {
  return (
    <main id="conteudo" className={styles.main} tabIndex={-1}>
      <div className={styles.intro}>
        <h1 className={styles.title}>Saiba mais sobre o Adapta+</h1>
        <p className={styles.lead}>
          Entenda como as atividades são adaptadas, o que o sistema não faz e quais
          documentos oficiais servem de base.
        </p>
      </div>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="Nesta página">
          <p className={styles.tocTitle}>Nesta página</p>
          <ul className={styles.tocList} role="list">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a className={styles.tocLink} href={`#${section.id}`}>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.content}>
          <section
            id="como-funciona"
            className={styles.section}
            aria-labelledby="h-como"
            tabIndex={-1}
          >
            <h2 id="h-como" className={styles.sectionTitle}>
              Como funciona
            </h2>
            <ol className={styles.steps}>
              <li>
                <strong>
                  Você cola o texto ou importa um PDF ou Word e escolhe um perfil.
                </strong>
                O texto importado fica disponível para revisão antes da adaptação.
              </li>
              <li>
                <strong>A IA reescreve a linguagem e a estrutura.</strong> Ela deve manter
                o objetivo, as questões e as informações do original.
              </li>
              <li>
                <strong>O sistema aplica a formatação visual.</strong> A folha tem fundo
                branco, com fonte e espaçamento definidos pelo perfil.
              </li>
              <li>
                <strong>Você revisa antes de usar.</strong> Depois, pode copiar o texto ou
                baixar a folha em PDF ou Word editável.
              </li>
            </ol>
          </section>

          <section
            id="limitacoes"
            className={styles.section}
            aria-labelledby="h-limites"
            tabIndex={-1}
          >
            <h2 id="h-limites" className={styles.sectionTitle}>
              Limitações
            </h2>
            <p className={styles.sectionLead}>
              Conhecer o que o sistema não faz ajuda a usá-lo com segurança.
            </p>
            <ul className={styles.cards} role="list">
              {LIMITATIONS.map((item) => (
                <li key={item.title} className={styles.card}>
                  <h3 className={styles.cardTitle}>{item.title}</h3>
                  <p className={styles.cardText}>{item.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section
            id="privacidade"
            className={styles.section}
            aria-labelledby="h-privacidade"
            tabIndex={-1}
          >
            <h2 id="h-privacidade" className={styles.sectionTitle}>
              Privacidade e dados
            </h2>
            <div className={styles.notice}>
              <p>
                {process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser"
                  ? "A importação de arquivos e a exportação são processadas no navegador."
                  : "A importação de arquivos e a exportação são processadas no servidor do Adapta+."}{" "}
                A opção “Só formatar” organiza o texto no navegador. A adaptação com IA
                envia somente o texto revisado e as instruções de adaptação ao Google
                Gemini ou, quando configurada, à API da OpenAI.
              </p>
              <p>
                Por isso,{" "}
                <strong>
                  não inclua nomes, laudos ou outros dados pessoais de alunos
                </strong>
                . A LGPD tem regras específicas para dados de crianças e adolescentes. O
                Adapta+ funciona sem cadastro. As atividades são processadas em memória e
                a instalação pode usar um cache temporário de resultados, desativado por
                padrão.
              </p>
              <p>
                No plano gratuito do Gemini, o Google pode usar o conteúdo para melhorar
                produtos e permitir revisão humana. Não envie material confidencial. A
                verificação automática identifica apenas alguns formatos de e-mail, CPF e
                telefone. Confira também nomes, laudos e outros identificadores.
              </p>
              <p>
                Para limitar o uso da IA, o Worker registra contadores diários e um
                identificador derivado do IP e do minuto. A próxima tentativa aceita em
                outro minuto substitui os identificadores anteriores.
              </p>
              <p>
                O tratamento do texto enviado a um provedor depende dos termos e da
                configuração desse serviço. A hospedagem usa o endereço de rede para
                limitar chamadas à IA. Os contadores de uso e as métricas de operação do
                Adapta+ não incluem o conteúdo das atividades.
              </p>
              <p>
                <ExternalLink href="https://aistudio.google.com/docs/terms#data-use-unpaid">
                  Tratamento de dados na API Gemini
                </ExternalLink>
                {" · "}
                <ExternalLink href="https://developers.openai.com/api/docs/guides/your-data">
                  Tratamento de dados na API da OpenAI
                </ExternalLink>
              </p>
              {privacyContact && (
                <p>
                  Para questões de privacidade, escreva para{" "}
                  <a href={`mailto:${privacyContact}`}>{privacyContact}</a>.
                </p>
              )}
            </div>
          </section>

          <section id="acessibilidade" aria-labelledby="h-acessibilidade" tabIndex={-1}>
            <h2 id="h-acessibilidade" className={styles.sectionTitle}>
              Acessibilidade
            </h2>
            <p>
              Você pode navegar por teclado, usar o link “Ir para o conteúdo” e fechar os
              modais com Esc. A interface respeita a preferência por movimento reduzido.
            </p>
            <p>
              Os fluxos principais passam por testes de teclado e verificações
              automáticas. A avaliação manual com leitores de tela integra a validação da
              conformidade com a WCAG 2.2 AA.
            </p>
            <p>
              <ExternalLink href="https://www.w3.org/WAI/test-evaluate/">
                Orientações do W3C para avaliar acessibilidade
              </ExternalLink>
            </p>
          </section>

          <section
            id="referencias"
            className={styles.section}
            aria-labelledby="h-ref"
            tabIndex={-1}
          >
            <h2 id="h-ref" className={styles.sectionTitle}>
              Documentos oficiais e referências
            </h2>
            <p className={styles.sectionLead}>
              As regras dos perfis foram inspiradas nos documentos abaixo. O Adapta+ não é
              certificado nem endossado por essas instituições, e as regras devem ser
              revisadas por um psicopedagogo ou educador especial. Os links abrem sites
              externos, cujo conteúdo pode mudar.
            </p>

            {REFERENCE_GROUPS.map((group) => (
              <div key={group.id} className={styles.group}>
                <h3 className={styles.groupTitle}>{group.title}</h3>
                <p className={styles.groupText}>{group.description}</p>
                <ul className={styles.cards} role="list">
                  {group.items.map((item) => (
                    <li key={item.id} className={styles.card}>
                      <h4 className={styles.cardTitle}>{item.title}</h4>
                      <p className={styles.issuer}>{item.issuer}</p>
                      <p className={styles.cardText}>{item.summary}</p>
                      <p className={styles.cardText}>
                        <strong>Uso no Adapta+:</strong> {item.usage}
                      </p>
                      <ExternalLink href={item.url}>Abrir documento oficial</ExternalLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
