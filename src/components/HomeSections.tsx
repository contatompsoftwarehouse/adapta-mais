import Link from "next/link";
import type { LearningProfile, LearningProfileId } from "@/core/domain/learning-profile";
import { Button } from "./Button";
import styles from "./HomeSections.module.css";

type IconName = "document" | "reading" | "steps" | "structure" | "check" | "shield";

const iconPaths: Record<IconName, string> = {
  document:
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 M8 17h5",
  reading:
    "M3 5h7a2 2 0 0 1 2 2v13a3 3 0 0 0-3-3H3z M21 5h-7a2 2 0 0 0-2 2v13a3 3 0 0 1 3-3h6z",
  steps: "M9 6h12 M9 12h12 M9 18h12 M3 6h1 M3 12h1 M3 18h1",
  structure: "M4 4h16v5H4z M4 13h7v7H4z M15 13h5v7h-5z",
  check: "M5 12l4 4L19 6",
  shield: "M12 22s8-3.7 8-10V5l-8-3-8 3v7c0 6.3 8 10 8 10z M9 12l2 2 4-4",
};

function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

const profileIcons: Record<LearningProfileId, IconName> = {
  dyslexia: "reading",
  adhd: "steps",
  autism: "structure",
};

interface ActionProps {
  readonly onStart: () => void;
  readonly busy: boolean;
}

export function HomeHero({ onStart, busy }: ActionProps) {
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.heroContent}>
        <h1 id="home-title" className={styles.heroTitle}>
          Adapte atividades <span>para cada jeito de aprender.</span>
        </h1>
        <p className={styles.heroLead}>
          Transforme textos, PDFs e documentos do Word em atividades adaptadas para
          dislexia, TDAH e autismo.
        </p>
        <div className={styles.heroActions}>
          <Button onClick={onStart} disabled={busy} aria-haspopup="dialog">
            Adaptar atividade
          </Button>
          <a className={styles.secondaryAction} href="#como-funciona">
            Ver como funciona
          </a>
        </div>
      </div>
    </section>
  );
}

function ActivityExample() {
  return (
    <section className={styles.example} aria-labelledby="example-title">
      <div className={styles.exampleContent}>
        <h2 id="example-title">Da atividade original à folha para revisar</h2>
        <p>
          Confira como a formatação pode deixar o texto e as questões mais fáceis de
          acompanhar.
        </p>
        <ul className={styles.exampleList} role="list">
          <li>
            <Icon name="check" /> Copie o resultado como texto
          </li>
          <li>
            <Icon name="check" /> Baixe em PDF ou Word editável
          </li>
        </ul>
      </div>
      <div className={styles.exampleScene}>
        <figure className={styles.sample}>
          <figcaption className={styles.sampleCaption}>
            <span>
              <Icon name="document" /> Exemplo de atividade
            </span>
            <span>Dislexia</span>
          </figcaption>
          <div className={styles.samplePaper}>
            <p className={styles.sampleTitle}>O ciclo da água</p>
            <p>
              O calor do sol aquece a água. Parte dela vira vapor e sobe para a atmosfera.
            </p>
            <div className={styles.sampleQuestion}>
              <span aria-hidden="true">1</span>
              <p>
                O que acontece com a água quando ela <strong>evapora</strong>?
              </p>
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}

const steps = [
  {
    icon: "document",
    title: "Adicione a atividade",
    text: "Cole o texto ou importe um arquivo PDF ou Word.",
  },
  {
    icon: "structure",
    title: "Escolha o perfil",
    text: "Adapte com IA ou use Só formatar para manter a linguagem original.",
  },
  {
    icon: "check",
    title: "Revise e exporte",
    text: "Confira as questões e as alternativas antes de copiar ou baixar.",
  },
] as const;

interface HomeOverviewProps extends ActionProps {
  readonly profiles: readonly LearningProfile[];
  readonly showExample: boolean;
  readonly onSelectProfile: (profileId: LearningProfileId) => void;
}

export function HomeOverview({
  onStart,
  busy,
  profiles,
  onSelectProfile,
  showExample,
}: HomeOverviewProps) {
  return (
    <div className={styles.overview}>
      {showExample && <ActivityExample />}

      <section className={styles.section} aria-labelledby="profiles-title">
        <div className={styles.sectionHeading}>
          <h2 id="profiles-title">Perfis de aprendizagem</h2>
          <p>Escolha como o material deve ser organizado para a sua aula.</p>
        </div>
        <div className={styles.profiles}>
          {profiles.map((profile) => (
            <article
              className={styles.profile}
              data-profile={profile.id}
              key={profile.id}
            >
              <span className={styles.profileIcon}>
                <Icon name={profileIcons[profile.id]} />
              </span>
              <h3>{profile.label}</h3>
              <p>{profile.description}</p>
              <button
                type="button"
                className={styles.profileAction}
                disabled={busy}
                aria-label={`Usar perfil ${profile.label}`}
                aria-haspopup="dialog"
                onClick={() => onSelectProfile(profile.id)}
              >
                Usar perfil
              </button>
            </article>
          ))}
        </div>
      </section>

      <section
        id="como-funciona"
        tabIndex={-1}
        className={`${styles.section} ${styles.workflow}`}
        aria-labelledby="workflow-title"
      >
        <div className={styles.sectionHeading}>
          <h2 id="workflow-title">Como funciona</h2>
        </div>
        <ol className={styles.steps} role="list">
          {steps.map(({ icon, title, text }) => (
            <li key={title}>
              <span className={styles.stepIcon}>
                <Icon name={icon} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.finalCta} aria-labelledby="final-cta-title">
        <div className={styles.ctaMain}>
          <div className={styles.ctaContent}>
            <h2 id="final-cta-title">Prepare a próxima atividade</h2>
            <p>
              Escolha um perfil de aprendizagem e gere uma versão para revisar antes da
              aula. Sem cadastro.
            </p>
            <Button onClick={onStart} disabled={busy} aria-haspopup="dialog">
              Adaptar atividade
            </Button>
          </div>
          <div className={styles.ctaArtwork} aria-hidden="true">
            <div className={styles.ctaLayers}>
              <div className={styles.ctaSheet}>
                <Icon name="document" />
                <span className={styles.ctaSheetLines} />
                <span className={styles.ctaSheetCheck}>
                  <Icon name="check" />
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className={styles.ctaPrivacy}>
          <Icon name="shield" />
          <p>Retire os dados pessoais de alunos antes de usar a IA.</p>
          <Link href="/saiba-mais#privacidade">Como tratamos os dados</Link>
        </div>
      </section>
    </div>
  );
}
