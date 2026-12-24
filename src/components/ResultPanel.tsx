import { useEffect, useRef } from "react";
import { missingSourceValues } from "@/core/domain/activity-values";
import type { ExportFormat } from "@/core/ports/document-exporter.port";
import type { AdaptState } from "@/hooks/useAdaptActivity";
import { Button } from "./Button";
import { ResultSheet } from "./ResultSheet";
import styles from "./ResultPanel.module.css";

interface ResultPanelProps {
  readonly state: Exclude<AdaptState, { status: "idle" }>;
  readonly onCancel: () => void;
  readonly onRetry: () => void;
  readonly onEditOriginal: () => void;
  readonly onEdit: () => void;
  readonly onReviewChange: (reviewed: boolean) => void;
  readonly onCopy: () => void;
  readonly onExport: (format: ExportFormat) => void;
  readonly exporting: ExportFormat | null;
}

function LoadingState() {
  return (
    <div role="status" className={styles.loading}>
      <p className={styles.loadingText}>
        Adaptando a atividade. Isso pode levar até um minuto.
      </p>
      <div className={styles.skeleton} aria-hidden="true">
        <span className={`${styles.line} ${styles.lineTitle}`} />
        <span className={styles.line} />
        <span className={styles.line} />
        <span className={`${styles.line} ${styles.lineShort}`} />
      </div>
    </div>
  );
}

export function ResultPanel({
  state,
  onRetry,
  onCancel,
  onEditOriginal,
  onEdit,
  onReviewChange,
  onCopy,
  onExport,
  exporting,
}: ResultPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const activity = state.status === "success" ? state.result.activity : null;
  const status = state.status;
  const withOriginal =
    state.status === "success" &&
    (!state.result.formattedOnly ||
      state.fallbackMessage ||
      state.result.activity.manualRevision);
  const missingValues =
    state.status === "success" &&
    (!state.result.formattedOnly || state.result.activity.manualRevision)
      ? missingSourceValues(state.original, state.result.activity)
      : [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => headingRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [status, activity]);

  return (
    <section className={styles.panel} aria-labelledby="result-heading">
      <div className={styles.panelHeader}>
        <h2
          id="result-heading"
          ref={headingRef}
          tabIndex={-1}
          className={styles.heading}
          aria-describedby={
            state.status === "success" && state.fallbackMessage
              ? "fallback-status"
              : undefined
          }
        >
          Resultado
        </h2>
        {state.status === "success" && (
          <Button
            variant="secondary"
            onClick={onEdit}
            disabled={state.retrying}
            aria-haspopup="dialog"
          >
            {state.fallbackMessage ? "Revisar com sugestões" : "Editar atividade"}
          </Button>
        )}
      </div>

      {state.status === "loading" && (
        <>
          <LoadingState />
          <Button variant="secondary" onClick={onCancel}>
            Cancelar adaptação
          </Button>
        </>
      )}
      {state.status === "success" && (
        <div className={styles.success}>
          {state.fallbackMessage && (
            <div className={styles.fallback}>
              <p id="fallback-status" role="status">
                <strong>
                  {state.retrying
                    ? "Tentando a IA novamente."
                    : "Sua folha está disponível sem IA."}
                </strong>{" "}
                {state.retrying
                  ? "A folha atual continua disponível para copiar e baixar."
                  : state.fallbackMessage}
              </p>
              <div className={styles.toolbar}>
                <Button variant="secondary" disabled={state.retrying} onClick={onRetry}>
                  Tentar IA novamente
                </Button>
                <Button
                  variant="quiet"
                  disabled={state.retrying}
                  onClick={onEditOriginal}
                  aria-haspopup="dialog"
                >
                  Editar texto original
                </Button>
              </div>
            </div>
          )}
          {!state.fallbackMessage && (
            <Button variant="quiet" onClick={onEditOriginal} aria-haspopup="dialog">
              Editar texto original
            </Button>
          )}
          <div className={styles.resultBadgeRow}>
            <span className={styles.profileBadge}>{state.result.profile.label}</span>
            <span className={styles.resultBadge}>
              {state.result.activity.manualRevision
                ? "Revisão manual"
                : state.result.formattedOnly
                  ? "Formatação sem IA"
                  : "Sugestão adaptada"}
            </span>
          </div>
          {state.result.formattedOnly && !state.result.activity.manualRevision && (
            <p className={styles.meta}>A linguagem original foi mantida.</p>
          )}
          <p className={styles.review}>
            Revise o conteúdo antes de entregar ao aluno.
            {!state.result.formattedOnly &&
              " Confira os valores, a ordem das alternativas e se há pistas que revelem a resposta."}
          </p>
          {missingValues.length > 0 && (
            <p className={styles.review} role="status">
              Confira estes valores do original. Eles não aparecem da mesma forma no
              resultado: {missingValues.slice(0, 10).join(", ")}
              {missingValues.length > 10 ? "…" : "."}
            </p>
          )}
          <div className={withOriginal ? styles.comparison : undefined}>
            {withOriginal && (
              <section
                className={styles.original}
                aria-labelledby="comparison-source-heading"
              >
                <h3 id="comparison-source-heading">Texto original</h3>
                <p>{state.original}</p>
              </section>
            )}
            <ResultSheet
              activity={state.result.activity}
              visual={state.result.profile.visual}
              formattedOnly={state.result.formattedOnly}
            />
          </div>
          {state.result.activity.teacherNotes && (
            <details className={styles.notes}>
              <summary className={styles.notesSummary}>O que foi alterado</summary>
              <p className={styles.notesText}>{state.result.activity.teacherNotes}</p>
            </details>
          )}
          {!state.result.formattedOnly && (
            <label className={styles.reviewConfirmation}>
              <input
                type="checkbox"
                checked={state.reviewed}
                onChange={(event) => onReviewChange(event.target.checked)}
              />
              <span>
                Conferi o texto adaptado com o original e revisei questões, fatos e
                instruções.
              </span>
            </label>
          )}
          <div className={styles.toolbar}>
            <Button variant="secondary" onClick={onCopy} disabled={!state.reviewed}>
              Copiar texto
            </Button>
            <Button
              variant="secondary"
              onClick={() => onExport("pdf")}
              disabled={!state.reviewed || exporting !== null}
            >
              {exporting === "pdf" ? "Gerando PDF…" : "Baixar PDF"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => onExport("docx")}
              disabled={!state.reviewed || exporting !== null}
            >
              {exporting === "docx" ? "Gerando Word…" : "Baixar Word"}
            </Button>
            <span className="visually-hidden" role="status">
              {exporting &&
                (exporting === "pdf" ? "Preparando PDF." : "Preparando Word.")}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
