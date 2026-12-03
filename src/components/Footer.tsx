import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.columns}>
          <div className={styles.identity}>
            <Link href="/" className={styles.brand} aria-label="Adapta+, início">
              <BrandLogo />
            </Link>
            <p>Adaptação de atividades escolares para dislexia, TDAH e autismo.</p>
          </div>

          <nav className={styles.links} aria-labelledby="footer-product">
            <h2 id="footer-product">Produto</h2>
            <ul role="list">
              <li>
                <Link href="/">Início</Link>
              </li>
              <li>
                <Link href="/#como-funciona">Como funciona</Link>
              </li>
              <li>
                <Link href="/saiba-mais">Saiba mais</Link>
              </li>
            </ul>
          </nav>

          <nav className={styles.links} aria-labelledby="footer-transparency">
            <h2 id="footer-transparency">Transparência</h2>
            <ul role="list">
              <li>
                <Link href="/saiba-mais#privacidade">Privacidade</Link>
              </li>
              <li>
                <Link href="/saiba-mais#limitacoes">Limitações</Link>
              </li>
              <li>
                <Link href="/saiba-mais#referencias">Documentos oficiais</Link>
              </li>
            </ul>
          </nav>
        </div>

        <p className={styles.copyright}>
          © <a href="https://imapstories.com.br/">Imap Stories</a>. Todos os direitos
          reservados.
        </p>
      </div>
    </footer>
  );
}
