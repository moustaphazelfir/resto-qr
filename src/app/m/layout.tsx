import type { Metadata } from "next";
import { carteFontClasses } from "@/lib/carte-fonts";
import "../carte.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function CarteLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${carteFontClasses} nox`}>{children}</div>;
}
