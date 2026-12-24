"use client";

import {
  useLayoutEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import styles from "./Modal.module.css";

interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string;
  readonly wide?: boolean;
  readonly children: ReactNode;
}

function tabStops(dialog: HTMLDialogElement) {
  const elements = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      "a[href], button, input, select, textarea, summary, [tabindex]",
    ),
  ).filter(
    (element) =>
      (element.tabIndex >= 0 || element.matches("summary:not([tabindex])")) &&
      !element.matches(":disabled") &&
      !element.closest("[inert]") &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === "visible",
  );
  return elements.filter((element) => {
    if (
      !(element instanceof HTMLInputElement) ||
      element.type !== "radio" ||
      !element.name
    )
      return true;
    const group = elements.filter(
      (candidate): candidate is HTMLInputElement =>
        candidate instanceof HTMLInputElement &&
        candidate.type === "radio" &&
        candidate.name === element.name &&
        candidate.form === element.form,
    );
    return element === (group.find((candidate) => candidate.checked) ?? group[0]);
  });
}

export function Modal({ open, onClose, title, description, wide, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const opener = document.activeElement;
    const firstFocus =
      dialog.querySelector<HTMLElement>("[data-initial-focus]") ?? titleRef.current;
    firstFocus?.setAttribute("autofocus", "");
    dialog.showModal();
    if (firstFocus && document.activeElement !== firstFocus) firstFocus.focus();

    return () => {
      dialog.close();
      // The opener may belong to a parent dialog that is closing at the same time.
      if (
        document.activeElement === document.body &&
        opener instanceof HTMLElement &&
        opener.isConnected &&
        !opener.closest("dialog:not([open])")
      ) {
        opener.focus();
      }
    };
  }, [open]);

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onClose();
      return;
    }
    if (event.key !== "Tab") return;

    const stops = tabStops(event.currentTarget);
    const first = stops[0];
    const last = stops.at(-1);
    const active = document.activeElement;
    if (
      event.shiftKey ? active === first || active === titleRef.current : active === last
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-wide={wide || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={handleKeyDown}
      onClick={handleBackdropClick}
    >
      <div className={styles.content}>
        <div className={styles.header}>
          <div>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className={styles.title}>
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Fechar"
          >
            <svg
              viewBox="0 0 16 16"
              width="16"
              height="16"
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
        {open && <div className={styles.body}>{children}</div>}
      </div>
    </dialog>
  );
}
