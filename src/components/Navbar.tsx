"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActivityEditor } from "./ActivityEditorProvider";
import { BrandLogo } from "./BrandLogo";
import { Button } from "./Button";
import styles from "./Navbar.module.css";

const items = [
  { href: "/", label: "Início" },
  { href: "/saiba-mais", label: "Saiba mais" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { setIsEditorOpen } = useActivityEditor();
  const openEditor = () => setIsEditorOpen(true);
  const actionLabel = (
    <>
      Adaptar<span className={styles.actionDetail}> atividade</span>
    </>
  );

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="Adapta+, início">
          <BrandLogo />
        </Link>
        <nav aria-label="Principal">
          <ul className={styles.list}>
            {items.map((item) => (
              <li
                key={item.href}
                className={item.href === "/" ? styles.homeLink : undefined}
              >
                <Link
                  href={item.href}
                  className={styles.link}
                  aria-current={pathname === item.href ? "page" : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.action}>
          {pathname === "/" ? (
            <Button
              onClick={openEditor}
              aria-label="Adaptar atividade"
              aria-haspopup="dialog"
            >
              {actionLabel}
            </Button>
          ) : (
            <Link
              href="/"
              onNavigate={openEditor}
              aria-label="Adaptar atividade"
              aria-haspopup="dialog"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
