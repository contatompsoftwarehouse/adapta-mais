import { useEffect, useRef } from "react";
import type { ExportFormat } from "@/core/ports/document-exporter.port";
import type { AdaptState } from "@/hooks/useAdaptActivity";
import { Button } from "./Button";
import { ResultSheet } from "./ResultSheet";
import styles from "./ResultPanel.module.css";

interface ResultPanelProps {
  readonly state: Exclude<AdaptState, { status: "idle" }>;
  readonly canSubmit: boolean;
  readonly onCancel: () => void;
  readonly originalText: string;
  readonly onRetry: () => void;
  readonly onFormat: () => void;
  readonly onEdit: () => void;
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
  canSubmit,
  onRetry,
  onCancel,
  originalText,
  onFormat,
  onEdit,
  onCopy,
  onExport,
  exporting,
}: ResultPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => headingRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [state]);

  return (
    <section className={styles.panel} aria-labelledby="result-heading">
      <div className={styles.panelHeader}>
        <h2 id="result-heading" ref={headingRef} tabIndex={-1} className={styles.heading}>
          Resultado
        </h2>
        {state.status !== "loading" && (
          <Button variant="secondary" onClick={onEdit} aria-haspopup="dialog">
            Editar atividade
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
      {state.status === "error" && (
        <div className={styles.error}>
          <div role="alert">
            <p className={styles.errorTitle}>Não foi possível adaptar</p>
            <p className={styles.errorMessage}>{state.message}</p>
            <p className={styles.errorMessage}>Seu texto foi mantido.</p>
          </div>
          <div className={styles.toolbar}>
            <Button variant="secondary" disabled={!canSubmit} onClick={onRetry}>
              Tentar novamente
            </Button>
            <Button disabled={!canSubmit} onClick={onFormat}>
              Só formatar
            </Button>
          </div>
        </div>
      )}

      {state.status === "success" && (
        <div className={styles.success}>
          <p className={styles.meta}>
            {state.result.formattedOnly ? "Formatação sem IA" : "Sugestão de adaptação"} ·{" "}
            {state.result.profile.label}
          </p>
          {state.result.formattedOnly && (
            <p className={styles.meta}>A linguagem original foi mantida.</p>
          )}
          <p className={styles.review}>
            Revise o conteúdo antes de entregar ao aluno.
            {!state.result.formattedOnly &&
              " Confira o objetivo, os dados, a ordem das alternativas e se há pistas que revelem a resposta."}
          </p>
          <div className={styles.toolbar}>
            <Button variant="secondary" onClick={onCopy}>
              Copiar texto
            </Button>
            <Button
              variant="secondary"
              onClick={() => onExport("pdf")}
              disabled={exporting !== null}
            >
              {exporting === "pdf" ? "Gerando PDF…" : "Baixar PDF"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => onExport("docx")}
              disabled={exporting !== null}
            >
              {exporting === "docx" ? "Gerando Word…" : "Baixar Word"}
            </Button>
            <span className="visually-hidden" role="status">
              {exporting &&
                (exporting === "pdf" ? "Preparando PDF." : "Preparando Word.")}
            </span>
          </div>
          {!state.result.formattedOnly && (
            <details className={styles.notes}>
              <summary className={styles.notesSummary}>
                Comparar com a atividade original
              </summary>
              <p className={styles.notesText}>{originalText}</p>
            </details>
          )}
          <ResultSheet
            activity={state.result.activity}
            visual={state.result.profile.visual}
            formattedOnly={state.result.formattedOnly}
          />
          {state.result.activity.teacherNotes && (
            <details className={styles.notes}>
              <summary className={styles.notesSummary}>O que foi alterado</summary>
              <p className={styles.notesText}>{state.result.activity.teacherNotes}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
