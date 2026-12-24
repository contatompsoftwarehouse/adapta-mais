import { useRef, useState, type DragEvent } from "react";
import type { ImportState } from "@/hooks/useImportActivity";
import { DOCX_MIME_TYPE } from "@/core/domain/document-type";
import { MAX_PDF_PAGES, MAX_UPLOAD_MB } from "@/core/domain/activity-limits";
import { Button } from "./Button";
import styles from "./DocumentImport.module.css";

interface DocumentImportProps {
  readonly disabled: boolean;
  readonly state: ImportState;
  readonly warningsId: string;
  readonly onFile: (file: File) => void;
}

function hasFile(event: DragEvent) {
  return event.dataTransfer.types.includes("Files");
}

export function DocumentImport({ disabled, state, onFile, warningsId }: DocumentImportProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [multipleFiles, setMultipleFiles] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    if (!hasFile(event)) return;
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const { files } = event.dataTransfer;
    setMultipleFiles(files.length > 1);
    if (files.length === 1) onFile(files[0]);
  }

  return (
    <div>
      <div
        className={styles.dropzone}
        data-dragging={dragging && !disabled}
        onDragOver={(event) => {
          if (!hasFile(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          )
            setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <input
          ref={input}
          type="file"
          accept={`.pdf,.docx,application/pdf,${DOCX_MIME_TYPE}`}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file && !disabled) {
              setMultipleFiles(false);
              onFile(file);
            }
          }}
        />
        <Button
          variant="secondary"
          disabled={disabled}
          onClick={() => input.current?.click()}
          aria-describedby="import-hint"
        >
          Importar arquivo
        </Button>
        <p id="import-hint" className={styles.hint}>
          Selecione ou arraste um PDF ou Word (.docx) de até {MAX_UPLOAD_MB} MB. PDFs
          podem ter até {MAX_PDF_PAGES} páginas. Remova dados pessoais de alunos antes de
          importar.{" "}
          {process.env.NEXT_PUBLIC_DOCUMENTS_MODE === "browser"
            ? "O arquivo é lido neste navegador."
            : "O arquivo será enviado ao servidor do Adapta+ para leitura."}
        </p>
      </div>
      <div role="status" className={styles.status}>
        {state.status === "loading" && <p>Lendo o arquivo…</p>}
        {state.status === "success" && (
          <p>Texto importado. Revise e edite abaixo antes de continuar.</p>
        )}
      </div>
      {multipleFiles && (
        <p role="alert" className={styles.error}>
          Importe um arquivo por vez.
        </p>
      )}
      {!multipleFiles && state.status === "error" && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      {state.status === "success" && state.warnings.length > 0 && (
        <section className={styles.warnings} id={warningsId} tabIndex={-1}
          aria-labelledby={`${warningsId}-title`}>
          <h4 id={`${warningsId}-title`}>Pontos de atenção da importação</h4>
          <p id={`${warningsId}-summary`}>
            Compare os avisos com o documento original antes de continuar.
          </p>
          <ul>
            {state.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
