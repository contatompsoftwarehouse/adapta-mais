import { useId, useState } from "react";
import type { ActivityDraft } from "@/core/domain/activity-editor";
import type { LearningProfileId } from "@/core/domain/learning-profile";
import {
  addResponseDirection,
  hasResponseDirection,
  moveParagraphToInstructions,
  splitBlocksIntoSentences,
  wordsForHighlighting,
  type RevisionPatch,
} from "@/core/domain/activity-revision";
import { Button } from "./Button";
import styles from "./ResultEditor.module.css";

interface RevisionGuideProps {
  readonly draft: ActivityDraft;
  readonly profileId: LearningProfileId;
  readonly original: string;
  readonly onApply: (patch: RevisionPatch, message: string) => void;
  readonly onUndo: () => void;
  readonly canUndo: boolean;
  readonly status: string;
}

function excerpt(text: string) {
  const singleLine = text.trim().replace(/\s+/g, " ");
  return singleLine.length <= 84 ? singleLine : `${singleLine.slice(0, 81)}…`;
}

export function RevisionGuide({
  draft,
  profileId,
  original,
  onApply,
  onUndo,
  canUndo,
  status,
}: RevisionGuideProps) {
  const controlId = useId();
  const [choice, setChoice] = useState("");
  const [input, setInput] = useState(draft.highlightWords?.join(", ") ?? "");
  const selected = choice === "" ? -1 : Number(choice);
  const responsePatch =
    profileId === "autism" ? addResponseDirection(draft, selected, input) : undefined;

  return (
    <section className={styles.guide} aria-labelledby={`${controlId}-title`}>
      <h3 id={`${controlId}-title`}>Revisão guiada sem IA</h3>
      <div className={styles.guideColumns}>
        <div className={styles.guideFields}>
          {profileId === "dyslexia" && (
            <ReadingSuggestions
              draft={draft}
              input={input}
              setInput={setInput}
              controlId={controlId}
              onApply={onApply}
            />
          )}
          {profileId === "adhd" && (
            <StepSuggestions
              draft={draft}
              choice={choice}
              setChoice={setChoice}
              selected={selected}
              controlId={controlId}
              onApply={onApply}
            />
          )}
          {profileId === "autism" && (
            <>
              <p>
                {draft.questions.length
                  ? "Indique o formato esperado da resposta em uma questão."
                  : "Adicione uma questão no editor para indicar como responder."}
              </p>
              <label htmlFor={controlId}>Questão a orientar</label>
              <select
                id={controlId}
                className={styles.input}
                value={choice}
                onChange={(event) => setChoice(event.target.value)}
              >
                <option value="">Selecione a questão</option>
                {draft.questions.map(({ number, statement }, index) => (
                  <option key={index} value={index}>
                    {number}) {excerpt(statement)}
                  </option>
                ))}
              </select>
              <label htmlFor={`${controlId}-response`}>Como responder</label>
              <input
                id={`${controlId}-response`}
                className={styles.input}
                maxLength={300}
                placeholder="Ex.: escreva uma frase completa"
                value={input}
                onChange={(event) => setInput(event.target.value)}
              />
              {draft.questions[selected] &&
                hasResponseDirection(draft.questions[selected].statement) && (
                  <p>
                    Esta questão já tem uma orientação. Você pode alterá-la no enunciado.
                  </p>
                )}
              <Button
                variant="secondary"
                disabled={!responsePatch}
                onClick={() => {
                  if (responsePatch)
                    onApply(responsePatch, "Orientação acrescentada à questão.");
                }}
              >
                Acrescentar orientação
              </Button>
            </>
          )}
          <Button variant="quiet" disabled={!canUndo} onClick={onUndo}>
            Desfazer última sugestão
          </Button>
          <p role="status" className={styles.guideStatus}>
            {status}
          </p>
        </div>
        <details open className={styles.guideOriginal}>
          <summary>Texto original</summary>
          <div
            className={styles.guideSource}
            role="region"
            aria-label="Texto original para comparação"
            tabIndex={0}
          >
            <p>{original}</p>
          </div>
        </details>
      </div>
    </section>
  );
}

type Apply = RevisionGuideProps["onApply"];

function ReadingSuggestions({
  draft,
  input,
  setInput,
  controlId,
  onApply,
}: {
  draft: ActivityDraft;
  input: string;
  setInput: (input: string) => void;
  controlId: string;
  onApply: Apply;
}) {
  const paragraphs = splitBlocksIntoSentences(draft.passage);
  const words = wordsForHighlighting(input, draft.passage);
  return (
    <>
      <p>Divida o texto-base em parágrafos curtos e escolha palavras para destacar.</p>
      <Button
        variant="secondary"
        disabled={paragraphs.length === draft.passage.length}
        onClick={() => onApply({ passage: paragraphs }, "Parágrafos divididos.")}
      >
        Dividir parágrafos
      </Button>
      <label htmlFor={controlId}>Palavras para destacar</label>
      <input
        id={controlId}
        className={styles.input}
        value={input}
        onChange={(event) => setInput(event.target.value)}
        maxLength={360}
        aria-describedby={`${controlId}-hint`}
      />
      <p id={`${controlId}-hint`}>
        Use palavras do texto-base, separadas por vírgulas. Até duas recebem destaque por frase.
      </p>
      <Button
        variant="secondary"
        disabled={!words.length || words.join("\n") === draft.highlightWords?.join("\n")}
        onClick={() =>
          onApply({ highlightWords: words }, `Destaques aplicados a ${words.join(", ")}.`)
        }
      >
        Aplicar destaques
      </Button>
      {Boolean(draft.highlightWords?.length) && (
        <Button
          variant="quiet"
          onClick={() => onApply({ highlightWords: undefined }, "Destaques removidos.")}
        >
          Remover destaques
        </Button>
      )}
    </>
  );
}

function StepSuggestions({
  draft,
  choice,
  setChoice,
  selected,
  controlId,
  onApply,
}: {
  draft: ActivityDraft;
  choice: string;
  setChoice: (choice: string) => void;
  selected: number;
  controlId: string;
  onApply: Apply;
}) {
  const instructions = splitBlocksIntoSentences(draft.instructions);
  return (
    <>
      <p>Escolha um trecho que contenha comandos para organizá-lo em passos numerados.</p>
      <label htmlFor={controlId}>Trecho de comandos</label>
      <select
        id={controlId}
        className={styles.input}
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
      >
        <option value="">Selecione um trecho do texto-base</option>
        {draft.passage.map(
          (paragraph, index) =>
            paragraph.trim() && (
              <option key={index} value={index}>
                {excerpt(paragraph)}
              </option>
            ),
        )}
      </select>
      <Button
        variant="secondary"
        disabled={!draft.passage[selected]?.trim()}
        onClick={() => {
          const patch = moveParagraphToInstructions(draft, selected);
          if (!patch) return;
          onApply(patch, "Trecho movido para O que fazer.");
          setChoice("");
        }}
      >
        Mover para os passos
      </Button>
      {instructions.length !== draft.instructions.length && (
        <Button
          variant="secondary"
          onClick={() => onApply({ instructions }, "Instruções separadas em passos.")}
        >
          Separar passos existentes
        </Button>
      )}
    </>
  );
}
