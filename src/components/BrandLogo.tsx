import Image from "next/image";
import styles from "./BrandLogo.module.css";

export function BrandLogo() {
  return (
    <span className={styles.logo} aria-hidden="true">
      <Image src="/adapta-logo.webp" alt="" width={768} height={256} unoptimized />
    </span>
  );
}
