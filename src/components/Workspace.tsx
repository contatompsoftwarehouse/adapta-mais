"use client";

import { useEffect, useState } from "react";
import { downloadActivity } from "@/client/document-api";
import { MAX_INPUT_CHARS } from "@/client/limits";
import { activityToPlainText } from "@/core/domain/activity-text";
import { privacyWarning } from "@/core/domain/activity-privacy";
import type { LearningProfileId } from "@/core/domain/learning-profile";
import type { ExportFormat } from "@/core/ports/document-exporter.port";
import { listProfiles } from "@/core/profiles";
import { useAdaptActivity } from "@/hooks/useAdaptActivity";
import { useImportActivity } from "@/hooks/useImportActivity";
import { useActivityEditor } from "./ActivityEditorProvider";
import { ActivityForm, type ActivityStep } from "./ActivityForm";
import { ConfirmDialog } from "./ConfirmDialog";
import { ConsentDialog } from "./ConsentDialog";
import { DocumentImport } from "./DocumentImport";
import { HomeHero, HomeOverview } from "./HomeSections";
import { Modal } from "./Modal";
import { ResultPanel } from "./ResultPanel";
import { useToast } from "./ToastProvider";
import styles from "./Workspace.module.css";

const profiles = listProfiles();

export function Workspace() {
  const [text, setText] = useState("");
  const [profileId, setProfileId] = useState<LearningProfileId>("dyslexia");
  const { isEditorOpen, setIsEditorOpen } = useActivityEditor();
  const [step, setStep] = useState<ActivityStep>("Atividade");
  const [isConsentOpen, setIsConsentOpen] = useState(false);
  const [isClearOpen, setIsClearOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);

  const { state, adapt, format, reset } = useAdaptActivity();
  const { state: importState, read, reset: resetImport } = useImportActivity();
  const { showToast } = useToast();
  const isLoading = state.status === "loading";
  const isImporting = importState.status === "loading";
  const canSubmit =
    Boolean(text.trim()) && text.length <= MAX_INPUT_CHARS && !isLoading && !isImporting;

  useEffect(() => {
    if (state.status === "success") {
      showToast(
        "success",
        state.result.formattedOnly
          ? "Atividade formatada. Revise antes de usar."
          : "Atividade adaptada. Revise antes de usar.",
      );
    }
  }, [state, showToast]);

  useEffect(() => {
    if (importState.status === "success")
      document.getElementById("activity-text")?.focus();
  }, [importState]);

  function openEditor(profile?: LearningProfileId) {
    if (profile) {
      if (profile !== profileId) reset();
      setProfileId(profile);
      setStep(canSubmit ? "Perfil" : "Atividade");
    }
    setIsEditorOpen(true);
  }

  function handleTextChange(value: string) {
    setText(value);
    reset();
  }

  function handleSubmit() {
    if (canSubmit && !privacyWarning(text)) setIsConsentOpen(true);
  }

  function handleConsentConfirm() {
    setIsConsentOpen(false);
    if (!canSubmit || privacyWarning(text)) return;
    setIsEditorOpen(false);
    setStep("Atividade");
    void adapt({ text, profileId, confirmedNoPersonalData: true });
  }

  function handleFormat() {
    if (!canSubmit) return;
    setIsEditorOpen(false);
    setStep("Atividade");
    format({ text, profileId });
  }

  function handleClearConfirm() {
    handleTextChange("");
    resetImport();
    setIsClearOpen(false);
    requestAnimationFrame(() => document.getElementById("activity-text")?.focus());
    showToast("info", "Texto removido.");
  }

  function readFile(file: File) {
    void read(file, (result) => handleTextChange(result.text));
  }

  function handleFile(file: File) {
    if (text.length > 0) {
      setPendingFile(file);
    } else {
      readFile(file);
    }
  }

  async function handleCopy() {
    if (state.status !== "success") return;
    try {
      await navigator.clipboard.writeText(
        activityToPlainText(state.result.activity, state.result.formattedOnly),
      );
      showToast("success", "Texto copiado.");
    } catch {
      showToast("error", "Não foi possível copiar. Selecione o texto manualmente.");
    }
  }

  async function handleExport(format: ExportFormat) {
    if (state.status !== "success" || exporting) return;
    setExporting(format);
    try {
      await downloadActivity(state.result, format);
      showToast("success", "Arquivo pronto para download.");
    } catch (error) {
      showToast(
        "error",
        error instanceof Error ? error.message : "Não foi possível exportar.",
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <HomeHero busy={isLoading} onStart={() => openEditor()} />

      {state.status !== "idle" && (
        <div className={styles.result}>
          <ResultPanel
            state={state}
            canSubmit={canSubmit}
            onRetry={handleSubmit}
            onCancel={() => {
              reset();
              setStep("Revisão");
              openEditor();
            }}
            originalText={text}
            onFormat={handleFormat}
            onEdit={() => {
              setStep("Atividade");
              openEditor();
            }}
            onCopy={() => void handleCopy()}
            onExport={(format) => void handleExport(format)}
            exporting={exporting}
          />
        </div>
      )}

      <HomeOverview
        busy={isLoading}
        profiles={profiles}
        onStart={() => openEditor()}
        onSelectProfile={openEditor}
        showExample={state.status === "idle"}
      />

      <Modal
        open={isEditorOpen}
        onClose={() => {
          if (isImporting) resetImport();
          setIsEditorOpen(false);
        }}
        title="Adaptar atividade"
        wide
      >
        <ActivityForm
          step={step}
          onStepChange={setStep}
          text={text}
          onTextChange={handleTextChange}
          profiles={profiles}
          profileId={profileId}
          onProfileChange={(id) => {
            reset();
            setProfileId(id);
          }}
          onSubmit={handleSubmit}
          onClear={() => setIsClearOpen(true)}
          onFormat={handleFormat}
          busy={isLoading || isImporting}
          canContinue={canSubmit}
          maxChars={MAX_INPUT_CHARS}
          importControl={
            <DocumentImport
              disabled={isLoading || isImporting}
              state={importState}
              onFile={handleFile}
            />
          }
        />
      </Modal>

      <ConsentDialog
        open={isConsentOpen}
        onCancel={() => setIsConsentOpen(false)}
        onConfirm={handleConsentConfirm}
      />
      <ConfirmDialog
        open={isClearOpen}
        title="Limpar o texto?"
        message="O texto e o resultado atual serão removidos desta página."
        confirmLabel="Limpar texto"
        onCancel={() => setIsClearOpen(false)}
        onConfirm={handleClearConfirm}
      />
      <ConfirmDialog
        open={pendingFile !== null}
        title="Substituir o texto atual?"
        message="Se a importação for concluída, o conteúdo do arquivo substituirá o texto no campo."
        confirmLabel="Substituir e importar"
        onCancel={() => setPendingFile(null)}
        onConfirm={() => {
          if (pendingFile) readFile(pendingFile);
          setPendingFile(null);
        }}
      />
    </>
  );
}
