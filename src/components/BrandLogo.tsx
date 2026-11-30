import Image from "next/image";
import styles from "./BrandLogo.module.css";

export function BrandLogo() {
  return (
    <span className={styles.logo} aria-hidden="true">
      <Image src="/Logo%20Adapta%2B.png" alt="" width={2172} height={724} unoptimized />
    </span>
  );
}
