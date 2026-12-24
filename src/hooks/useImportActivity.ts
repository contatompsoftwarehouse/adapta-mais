import { useEffect, useRef, useState } from "react";
import { importActivity, type ImportedActivity } from "@/client/document-api";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/core/domain/activity-limits";

export type ImportState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; warnings: readonly string[] }
  | { status: "error"; message: string };

export function useImportActivity() {
  const [state, setState] = useState<ImportState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  async function read(file: File, onSuccess: (result: ImportedActivity) => void) {
    if (controllerRef.current) return;
    if (!file.size || file.size > MAX_UPLOAD_BYTES) {
      setState({
        status: "error",
        message: file.size
          ? `Selecione um arquivo de até ${MAX_UPLOAD_MB} MB.`
          : "O arquivo selecionado está vazio.",
      });
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ status: "loading" });
    try {
      const result = await importActivity(file, controller.signal);
      if (controller.signal.aborted) return;
      onSuccess(result);
      setState({ status: "success", warnings: result.warnings });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        message:
          error instanceof Error ? error.message : "Não foi possível importar o arquivo.",
      });
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }

  function reset() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState({ status: "idle" });
  }
  return { state, read, reset };
}
