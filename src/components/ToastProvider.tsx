"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import styles from "./ToastProvider.module.css";

type ToastKind = "success" | "error" | "info";

interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: string;
}

interface ToastContextValue {
  readonly showToast: (kind: ToastKind, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_VISIBLE = 3;
const DURATION_MS = 5000;
const KIND_LABEL: Record<ToastKind, string> = {
  success: "Sucesso",
  error: "Erro",
  info: "Aviso",
};

function ToastNotice({
  toast,
  dismiss,
}: {
  toast: Toast;
  dismiss: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const messageId = useId();

  useEffect(() => {
    if (hovered || focused || toast.kind === "error") return;
    const timer = window.setTimeout(() => dismiss(toast.id), DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [dismiss, focused, hovered, toast.id, toast.kind]);

  return (
    <div
      className={`${styles.toast} ${styles[toast.kind]}`}
      data-toast-id={toast.id}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => {
        setFocused(true);
        if (event.relatedTarget instanceof HTMLElement)
          previousFocus.current = event.relatedTarget;
      }}
      onBlur={() => setFocused(false)}
    >
      <p className={styles.message} id={messageId}>
        <span className="visually-hidden">{KIND_LABEL[toast.kind]}: </span>
        {toast.message}
      </p>
      <button
        type="button"
        className={styles.close}
        aria-label="Dispensar aviso"
        aria-describedby={messageId}
        onClick={() => {
          if (previousFocus.current?.isConnected) previousFocus.current.focus();
          dismiss(toast.id);
        }}
      >
        <svg
          viewBox="0 0 16 16"
          width="14"
          height="14"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M3 3l10 10M13 3 3 13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    const focusedId =
      document.activeElement?.closest<HTMLElement>("[data-toast-id]")?.dataset.toastId;
    setToasts((current) => {
      const next = [...current, { id, kind, message }];
      if (next.length > MAX_VISIBLE) {
        next.splice(
          next.findIndex((toast) => String(toast.id) !== focusedId),
          1,
        );
      }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className={styles.region}
        aria-live="polite"
        aria-relevant="additions text"
        data-toast-visible={toasts.length ? "" : undefined}
      >
        {toasts.map((toast) => (
          <ToastNotice key={toast.id} toast={toast} dismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast deve ser usado dentro de ToastProvider.");
  return context;
}
