import { privacyWarning } from "@/core/domain/activity-privacy";
import { useEffect, useRef, type ReactNode, type FormEvent } from "react";
import type { LearningProfile, LearningProfileId } from "@/core/domain/learning-profile";
import { Button } from "./Button";
import { ProfileSelector } from "./ProfileSelector";
import styles from "./ActivityForm.module.css";

const steps = ["Atividade", "Perfil", "Revisão"] as const;
export type ActivityStep = (typeof steps)[number];

interface ActivityFormProps {
  readonly step: ActivityStep;
  readonly onStepChange: (step: ActivityStep) => void;
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly profiles: readonly LearningProfile[];
  readonly profileId: LearningProfileId;
  readonly onProfileChange: (id: LearningProfileId) => void;
  readonly onSubmit: () => void;
  readonly onClear: () => void;
  readonly onFormat: () => void;
  readonly importControl: ReactNode;
  readonly importWarningsId?: string;
  readonly busy: boolean;
  readonly canContinue: boolean;
  readonly maxChars: number;
}

const titles: Record<ActivityStep, string> = {
  Atividade: "Adicione o material",
  Perfil: "Escolha o perfil de aprendizagem",
  Revisão: "Revise antes de gerar",
};

const instructions: Record<ActivityStep, string> = {
  Atividade: "Cole o texto ou importe um arquivo PDF ou Word.",
  Perfil: "Selecione o perfil que orientará a linguagem e a apresentação da folha.",
  Revisão: "Confira o perfil e escolha como gerar a atividade.",
};

const numberFormat = new Intl.NumberFormat("pt-BR");

export function ActivityForm({
  step,
  onStepChange,
  text,
  onTextChange,
  profiles,
  profileId,
  onProfileChange,
  onSubmit,
  onClear,
  onFormat,
  importControl,
  importWarningsId,
  busy,
  canContinue,
  maxChars,
}: ActivityFormProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const warning = privacyWarning(text);
  const previousStep = useRef(step);
  const position = steps.indexOf(step);
  const excess = text.length - maxChars;
  const profile = profiles.find((item) => item.id === profileId);
  const preview = text.trim().replace(/\s+/g, " ");

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    heading.current?.focus();
  }, [step]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canContinue) return;
    if (step === "Revisão") onSubmit();
    else onStepChange(steps[position + 1]);
  }

  return (
    <form
      className={styles.form}
      aria-labelledby="activity-step-title"
      onSubmit={handleSubmit}
    >
      <ol className={styles.steps} role="list" aria-label="Etapas da adaptação">
        {steps.map((item, index) => {
          const current = item === step;
          const complete = index < position;
          return (
            <li
              key={item}
              aria-current={current ? "step" : undefined}
              data-complete={complete || undefined}
            >
              <span className={styles.stepNumber} aria-hidden="true">
                {index + 1}
              </span>
              {item}
              {complete && <span className="visually-hidden"> (concluída)</span>}
            </li>
          );
        })}
      </ol>

      <div className={styles.stepContent}>
        <div className={styles.stepIntro}>
          <h3 id="activity-step-title" ref={heading} tabIndex={-1}>
            <span className="visually-hidden">
              Etapa {position + 1} de {steps.length}.{" "}
            </span>
            {titles[step]}
          </h3>
          <p>{instructions[step]}</p>
        </div>

        {step === "Atividade" && (
          <>
            {importControl}
            <div className={styles.field}>
              <label className={styles.label} htmlFor="activity-text">
                Atividade original
              </label>
              <textarea
                id="activity-text"
                className={styles.textarea}
                value={text}
                onChange={(event) => onTextChange(event.target.value)}
                placeholder="Cole o texto e as questões da atividade."
                aria-describedby={`activity-hint activity-counter${importWarningsId ? ` ${importWarningsId}-summary` : ""}`}
                aria-invalid={excess > 0}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
              />
              <div className={styles.meta}>
                <p id="activity-hint" role="status">
                  {warning ?? "Retire os dados pessoais de alunos."}
                </p>
                <p
                  id="activity-counter"
                  className={excess > 0 ? styles.counterOver : undefined}
                >
                  {excess > 0
                    ? `${numberFormat.format(excess)} caracteres acima do limite`
                    : `${numberFormat.format(text.length)} de ${numberFormat.format(maxChars)} caracteres`}
                </p>
                {importWarningsId && (
                  <a href={`#${importWarningsId}`}>Ver avisos da importação</a>
                )}
              </div>
              <p className="visually-hidden" role="status">
                {excess > 0 ? `A atividade excede o limite de ${numberFormat.format(maxChars)} caracteres. Reduza o texto para continuar.` : ""}
              </p>
            </div>
          </>
        )}

        {step === "Perfil" && (
          <ProfileSelector
            profiles={profiles}
            value={profileId}
            onChange={onProfileChange}
            disabled={busy}
            hideLegend
          />
        )}

        {step === "Revisão" && (
          <>
            <dl className={styles.summary}>
              <div className={styles.summaryItem}>
                <dt>Perfil escolhido</dt>
                <dd>{profile?.label}</dd>
              </div>
              <div className={styles.summaryItem}>
                <dt>Prévia da atividade original</dt>
                <dd>
                  {preview.length > 280 ? `${preview.slice(0, 280).trimEnd()}…` : preview}
                </dd>
              </div>
            </dl>
            <div className={styles.modes}>
              <div>
                <strong>Adaptar com IA</strong>
                <p>Ajusta a linguagem e aplica a formatação do perfil.</p>
              </div>
              <div>
                <strong>Só formatar</strong>
                <p>Aplica a apresentação do perfil e mantém o texto original.</p>
              </div>
            </div>
            {warning && <p role="alert">{warning}</p>}
          </>
        )}
      </div>

      <div className={styles.actions}>
        {step === "Atividade" ? (
          <Button variant="quiet" onClick={onClear} disabled={!text || busy}>
            Limpar texto
          </Button>
        ) : (
          <Button variant="quiet" onClick={() => onStepChange(steps[position - 1])}>
            Voltar
          </Button>
        )}
        <div className={styles.next}>
          {step === "Revisão" && (
            <Button variant="secondary" onClick={onFormat} disabled={!canContinue}>
              Só formatar
            </Button>
          )}
          <Button
            type="submit"
            disabled={!canContinue || (step === "Revisão" && !!warning)}
          >
            {step === "Revisão" ? "Adaptar com IA" : "Continuar"}
          </Button>
        </div>
      </div>
    </form>
  );
}
