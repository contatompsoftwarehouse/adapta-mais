"use client";

import { useEffect, useId, useState } from "react";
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
import { ResultEditor } from "./ResultEditor";
import { useToast } from "./ToastProvider";
import styles from "./Workspace.module.css";

const profiles = listProfiles();

export function Workspace() {
  const [text, setText] = useState("");
  const [profileId, setProfileId] = useState<LearningProfileId>("dyslexia");
  const { isEditorOpen, setIsEditorOpen } = useActivityEditor();
  const [step, setStep] = useState<ActivityStep>("Atividade");
  const [consent, setConsent] = useState<"adapt" | "retry" | null>(null);
  const [isClearOpen, setIsClearOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [isResultEditorOpen, setIsResultEditorOpen] = useState(false);
  const [confirmRetry, setConfirmRetry] = useState(false);

  const { state, adapt, format, retry, reset, updateActivity, setReviewed } =
    useAdaptActivity();
  const { state: importState, read, reset: resetImport } = useImportActivity();
  const importWarningsId = useId();
  const { showToast } = useToast();
  const isLoading =
    state.status === "loading" || (state.status === "success" && state.retrying === true);
  const isImporting = importState.status === "loading";
  const canSubmit =
    Boolean(text.trim()) && text.length <= MAX_INPUT_CHARS && !isLoading && !isImporting;

  const readyStatus =
    state.status === "success" && !state.fallbackMessage
      ? state.result.formattedOnly
        ? "formatted"
        : "adapted"
      : null;
  useEffect(() => {
    if (readyStatus) {
      showToast(
        "success",
        readyStatus === "formatted"
          ? "Atividade formatada. Revise antes de usar."
          : "Atividade adaptada. Revise antes de usar.",
      );
    }
  }, [readyStatus, showToast]);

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
    if (canSubmit && !privacyWarning(text)) setConsent("adapt");
  }

  function handleConsentConfirm() {
    setConsent(null);
    if (consent === "retry") {
      if (state.status === "success" && !privacyWarning(state.original)) retry();
      return;
    }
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
    if (state.status !== "success" || !state.reviewed) return;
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
    if (state.status !== "success" || !state.reviewed || exporting) return;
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
            onCancel={() => {
              reset();
              setStep("Revisão");
              openEditor();
            }}
            onRetry={() => {
              if (state.status === "success" && state.result.activity.manualRevision) {
                setConfirmRetry(true);
              } else setConsent("retry");
            }}
            onEditOriginal={() => {
              setStep("Atividade");
              openEditor();
            }}
            onEdit={() => setIsResultEditorOpen(true)}
            onReviewChange={setReviewed}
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
          importWarningsId={
            importState.status === "success" && importState.warnings.length
              ? importWarningsId
              : undefined
          }
          importControl={
            <DocumentImport
              disabled={isLoading || isImporting}
              state={importState}
              warningsId={importWarningsId}
              onFile={handleFile}
            />
          }
        />
      </Modal>

      <ConsentDialog
        open={consent !== null}
        onCancel={() => setConsent(null)}
        onConfirm={handleConsentConfirm}
      />
      <ConfirmDialog
        open={confirmRetry}
        title="Tentar adaptar com IA?"
        message="Se a IA responder, a nova sugestão substituirá a folha que você revisou. Se a tentativa falhar, sua revisão será mantida."
        confirmLabel="Tentar IA novamente"
        onCancel={() => setConfirmRetry(false)}
        onConfirm={() => {
          setConfirmRetry(false);
          setConsent("retry");
        }}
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

      {isResultEditorOpen && state.status === "success" && (
        <ResultEditor
          open
          activity={state.result.activity}
          guide={
            state.result.formattedOnly
              ? {
                  profileId: state.result.profile.id,
                  original: state.original,
                }
              : undefined
          }
          onClose={() => setIsResultEditorOpen(false)}
          onSave={(activity) => {
            updateActivity(activity);
            setIsResultEditorOpen(false);
            showToast("success", "Alterações salvas no resultado.");
          }}
        />
      )}
    </>
  );
}
