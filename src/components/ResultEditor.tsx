"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AdaptedActivity } from "@/core/domain/activity";
import { optionLabel, optionLetter } from "@/core/domain/activity-outline";
import {
  createActivityDraft,
  validateActivityDraft,
  type ActivityDraft,
  type ActivityDraftValidationError,
} from "@/core/domain/activity-editor";
import type { RevisionPatch } from "@/core/domain/activity-revision";
import type { LearningProfileId } from "@/core/domain/learning-profile";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Modal } from "./Modal";
import { RevisionGuide } from "./RevisionGuide";
import styles from "./ResultEditor.module.css";

interface ResultEditorProps {
  readonly open: boolean;
  readonly activity: AdaptedActivity;
  readonly guide?: { readonly profileId: LearningProfileId; readonly original: string };
  readonly onClose: () => void;
  readonly onSave: (activity: AdaptedActivity) => void;
}

function replaceItem(items: string[], index: number, value: string) {
  return items.map((item, itemIndex) => (itemIndex === index ? value : item));
}

function addOption(question: ActivityDraft["questions"][number]) {
  const { optionLabels } = question;
  let index = 0;
  if (optionLabels) {
    const used = new Set(optionLabels.map((label) => label.toLowerCase()));
    while (used.has(optionLetter(index))) index++;
  }
  return {
    ...question,
    options: [...question.options, ""],
    ...(optionLabels ? { optionLabels: [...optionLabels, optionLetter(index)] } : {}),
  };
}

interface GuidedChange {
  readonly previous: ActivityDraft;
  readonly patch: RevisionPatch;
}

export function ResultEditor({ open, activity, guide, onClose, onSave }: ResultEditorProps) {
  const [initial] = useState<ActivityDraft>(() => createActivityDraft(activity));
  const [draft, setDraft] = useState<ActivityDraft>(() => createActivityDraft(activity));
  const [error, setError] = useState<ActivityDraftValidationError>();
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const errorId = useId();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [changes, setChanges] = useState<GuidedChange[]>([]);
  const [guideStatus, setGuideStatus] = useState("");

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const latest = changes.at(-1);
  const changeKeys = latest ? Object.keys(latest.patch) as (keyof RevisionPatch)[] : [];
  const canUndo = Boolean(latest && changeKeys.every((key) => draft[key] === latest.patch[key]));

  useEffect(() => {
    if (!error) return;
    const field = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (field ?? errorRef.current)?.focus();
  }, [error]);

  function fieldFeedback(...path: PropertyKey[]) {
    if (error?.field.length !== path.length || !path.every((key, index) => key === error.field[index])) {
      return {};
    }
    return { "aria-invalid": true, "aria-describedby": errorId };
  }

  function inlineError(...path: PropertyKey[]) {
    return fieldFeedback(...path)["aria-invalid"] && (
      <p className={styles.fieldError} aria-hidden="true">{error?.message}</p>
    );
  }

  function requestClose() {
    if (dirty) setDiscardOpen(true);
    else onClose();
  }

  function save() {
    setError(undefined);
    const result = validateActivityDraft(draft, activity);
    if (!result.success) {
      setError(result);
      return;
    }
    if (guide && dirty) {
      onSave({
        ...result.activity,
        manualRevision: true,
        teacherNotes: !activity.manualRevision && draft.teacherNotes === initial.teacherNotes
          ? "Atividade editada pelo professor sem IA."
          : result.activity.teacherNotes,
      });
      return;
    }
    onSave(dirty ? result.activity : activity);
  }

  function reset() {
    setDraft(createActivityDraft(activity));
    setChanges([]);
    setGuideStatus("");
    setError(undefined);
  }

  function applySuggestion(patch: RevisionPatch, message: string) {
    setChanges([...changes, { previous: draft, patch }]);
    setDraft({ ...draft, ...patch });
    setGuideStatus(message);
    setError(undefined);
  }

  function undoSuggestion() {
    if (!latest || !canUndo) return;
    const restored = Object.fromEntries(changeKeys.map((key) => [key, latest.previous[key]]));
    setDraft({ ...draft, ...restored });
    setChanges(changes.slice(0, -1));
    setGuideStatus("Sugestão desfeita.");
    setError(undefined);
  }

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        title="Editar atividade"
        description="Revise o conteúdo antes de salvar ou exportar."
        wide
      >
        <form
          ref={formRef}
          className={styles.editor}
          noValidate
          onChangeCapture={() => { if (error) setError(undefined); }}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          {error && (
            <p className={styles.error} id={errorId} ref={errorRef} tabIndex={-1} role="alert">
              {error.message}
            </p>
          )}
          {guide && (
            <RevisionGuide
              draft={draft}
              {...guide}
              onApply={applySuggestion}
              onUndo={undoSuggestion}
              canUndo={canUndo}
              status={latest && !canUndo
                ? "O conteúdo desta seção mudou depois da sugestão. Suas edições foram mantidas."
                : guideStatus}
            />
          )}
          <section className={styles.section}>
            <label className={styles.label} htmlFor="editor-title">Título</label>
            <input
              id="editor-title"
              {...fieldFeedback("title")}
              className={styles.input}
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              maxLength={30_000}
            />
            {inlineError("title")}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3>Texto-base</h3>
              <Button
                variant="quiet"
                onClick={() => setDraft({ ...draft, passage: [...draft.passage, ""] })}
              >
                + Adicionar parágrafo
              </Button>
            </div>
            {draft.passage.map((paragraph, index) => (
              <div className={styles.lineRow} key={index}>
                <textarea
                  className={styles.textarea}
                  aria-label={`Parágrafo ${index + 1}`}
                  {...fieldFeedback("passage", index)}
                  value={paragraph}
                  onChange={(event) => setDraft({
                    ...draft,
                    passage: replaceItem(draft.passage, index, event.target.value),
                  })}
                />
                <Button
                  variant="quiet"
                  onClick={() => setDraft({
                    ...draft,
                    passage: draft.passage.filter((_, itemIndex) => itemIndex !== index),
                  })}
                  aria-label={`Remover parágrafo ${index + 1}`}
                >
                  Remover
                </Button>
                {inlineError("passage", index)}
              </div>
            ))}
            {draft.passage.length === 0 && <p className={styles.empty}>Nenhum texto-base.</p>}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3>O que fazer</h3>
              <Button
                variant="quiet"
                onClick={() => setDraft({ ...draft, instructions: [...draft.instructions, ""] })}
              >
                + Adicionar passo
              </Button>
            </div>
            {draft.instructions.map((instruction, index) => (
              <div className={styles.lineRow} key={index}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <input
                  className={styles.input}
                  aria-label={`Passo ${index + 1}`}
                  {...fieldFeedback("instructions", index)}
                  value={instruction}
                  onChange={(event) => setDraft({
                    ...draft,
                    instructions: replaceItem(draft.instructions, index, event.target.value),
                  })}
                />
                <Button
                  variant="quiet"
                  onClick={() => setDraft({
                    ...draft,
                    instructions: draft.instructions.filter((_, itemIndex) => itemIndex !== index),
                  })}
                  aria-label={`Remover passo ${index + 1}`}
                >
                  Remover
                </Button>
                {inlineError("instructions", index)}
              </div>
            ))}
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h3>Questões</h3>
              <Button
                variant="quiet"
                onClick={() => {
                  const nextNumber = draft.questions.reduce(
                    (maximum, question) => Number.isInteger(question.number)
                      ? Math.max(maximum, question.number) : maximum,
                    0,
                  ) + 1;
                  setDraft({
                    ...draft,
                    questions: [...draft.questions, { number: nextNumber, statement: "", options: [] }],
                  });
                }}
              >
                + Adicionar questão
              </Button>
            </div>

            {draft.questions.map((question, questionIndex) => (
              <fieldset className={styles.questionEditor} key={questionIndex}>
                <legend className="visually-hidden">Questão {questionIndex + 1} de {draft.questions.length}</legend>
                <div className={styles.questionHeader}>
                  <label>
                    Número da questão
                    <input
                      className={styles.numberInput}
                      type="number"
                      {...fieldFeedback("questions", questionIndex, "number")}
                      min={activity.questions.some(({ number }) => number === 0) ? 0 : 1}
                      max={9999}
                      value={Number.isNaN(question.number) ? "" : question.number}
                      onChange={(event) => {
                        const number = event.target.valueAsNumber;
                        setDraft({
                          ...draft,
                          questions: draft.questions.map((item, index) =>
                            index === questionIndex ? { ...item, number } : item,
                          ),
                        });
                      }}
                    />
                  </label>
                  <Button
                    variant="quiet"
                    onClick={() => setDraft({
                      ...draft,
                      questions: draft.questions.filter((_, index) => index !== questionIndex),
                    })}
                    aria-label={`Remover questão ${question.number}`}
                  >
                    Remover questão
                  </Button>
                </div>
                {inlineError("questions", questionIndex, "number")}

                <label className={styles.label} htmlFor={`statement-${questionIndex}`}>
                  Enunciado
                </label>
                <textarea
                  id={`statement-${questionIndex}`}
                  {...fieldFeedback("questions", questionIndex, "statement")}
                  className={styles.textarea}
                  value={question.statement}
                  onChange={(event) => setDraft({
                    ...draft,
                    questions: draft.questions.map((item, index) =>
                      index === questionIndex
                        ? { ...item, statement: event.target.value }
                        : item,
                    ),
                  })}
                />
                {inlineError("questions", questionIndex, "statement")}

                <div className={styles.optionsHeader}>
                  <span className={styles.label}>Alternativas</span>
                  <Button
                    variant="quiet"
                    onClick={() => setDraft({
                      ...draft,
                      questions: draft.questions.map((item, index) =>
                        index === questionIndex
                          ? addOption(item)
                          : item,
                      ),
                    })}
                  >
                    + Alternativa
                  </Button>
                </div>
                {question.options.map((option, optionIndex) => (
                  <div className={styles.optionRow} key={optionIndex}>
                    <span className={styles.optionLetter}>
                      {optionLabel(question, optionIndex)})
                    </span>
                    <textarea
                      className={styles.textarea}
                      rows={1}
                      aria-label={`Alternativa ${optionLabel(question, optionIndex)}`}
                      {...fieldFeedback("questions", questionIndex, "options", optionIndex)}
                      value={option}
                      onChange={(event) => setDraft({
                        ...draft,
                        questions: draft.questions.map((item, index) =>
                          index === questionIndex
                            ? {
                                ...item,
                                options: replaceItem(item.options, optionIndex, event.target.value),
                              }
                            : item,
                        ),
                      })}
                    />
                    <Button
                      variant="quiet"
                      onClick={() => setDraft({
                        ...draft,
                        questions: draft.questions.map((item, index) =>
                          index === questionIndex
                            ? {
                                ...item,
                                options: item.options.filter((_, index) => index !== optionIndex),
                                optionLabels: item.optionLabels?.filter((_, index) => index !== optionIndex),
                              }
                            : item,
                        ),
                      })}
                      aria-label={`Remover alternativa ${optionLabel(question, optionIndex)}`}
                    >
                      Remover
                    </Button>
                    {inlineError("questions", questionIndex, "options", optionIndex)}
                  </div>
                ))}
              </fieldset>
            ))}
          </section>

          <section className={styles.section}>
            <label className={styles.label} htmlFor="editor-notes">Observações ao professor</label>
            <textarea
              id="editor-notes"
              {...fieldFeedback("teacherNotes")}
              className={styles.textarea}
              value={draft.teacherNotes}
              onChange={(event) => setDraft({ ...draft, teacherNotes: event.target.value })}
            />
            {inlineError("teacherNotes")}
          </section>

          <div className={styles.actions}>
            <Button variant="quiet" onClick={reset} disabled={!dirty}>Restaurar resultado original</Button>
            <div className={styles.saveActions}>
              <Button variant="secondary" onClick={requestClose}>Cancelar</Button>
              <Button type="submit">Salvar alterações</Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={discardOpen}
        title="Descartar alterações?"
        message="As mudanças feitas neste resultado serão perdidas."
        confirmLabel="Descartar"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          onClose();
        }}
      />
    </>
  );
}
