"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "./Button";
import styles from "./ConsentDialog.module.css";
import { Modal } from "./Modal";

interface ConsentDialogProps {
  readonly open: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly onPrivacyNavigate: () => void;
}

function ConsentForm({
  onCancel,
  onConfirm,
  onPrivacyNavigate,
}: Omit<ConsentDialogProps, "open">) {
  const [checked, setChecked] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checked) onConfirm();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.text}>
        A adaptação envia o texto revisado a um serviço externo de IA. O Google Gemini é o
        provedor principal, e a OpenAI pode receber o texto quando estiver configurada
        como reserva. A opção “Só formatar” mantém o texto no navegador durante a
        formatação.
      </p>

      <label className={styles.check}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
        <span>
          Confirmo que a atividade não contém nomes, laudos nem outros dados pessoais de
          alunos.
        </span>
      </label>

      <p className={styles.link}>
        <Link href="/saiba-mais#privacidade" onNavigate={onPrivacyNavigate}>
          Entenda como os dados são tratados
        </Link>
      </p>

      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!checked}>
          Adaptar com IA
        </Button>
      </div>
    </form>
  );
}

export function ConsentDialog({
  open,
  onCancel,
  onConfirm,
  onPrivacyNavigate,
}: ConsentDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title="Antes de adaptar">
      <ConsentForm
        onCancel={onCancel}
        onConfirm={onConfirm}
        onPrivacyNavigate={onPrivacyNavigate}
      />
    </Modal>
  );
}
