import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "./providers";
import { ConnectButton } from "@/components/ConnectButton";
import { Logo } from "@/components/Logo";
import { OrbitField } from "@/components/fx/OrbitField";
import { ScrollProgress } from "@/components/fx/ScrollProgress";

export const metadata: Metadata = {
  title: "Avalo — Tu cripto te avala",
  description:
    "Comprá y vendé en cuotas entre personas. Tu cripto queda como aval en un contrato no-custodial. Sin tarjeta, sin banco, sin intereses ocultos.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body>
        <Providers>
          <OrbitField />
          <ScrollProgress />
          <div className="relative min-h-dvh">
            <header className="sticky top-0 z-30 border-b border-border/60 bg-background/60 backdrop-blur-xl">
              <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
                <Link href="/" className="flex items-center gap-2" aria-label="Avalo home">
                  <Logo />
                </Link>
                <nav className="flex items-center gap-1 text-sm">
                  <NavLink href="/operations">Operaciones</NavLink>
                  <NavLink href="/create">Crear</NavLink>
                  <NavLink href="/docs">Docs</NavLink>
                  <div className="mx-2 h-5 w-px bg-border" />
                  <ConnectButton />
                </nav>
              </div>
            </header>
            <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
            <footer className="mt-24 border-t border-border/60 bg-background/60 backdrop-blur-sm">
              <div className="mx-auto max-w-6xl px-6 py-10">
                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <Logo className="h-5 w-auto" />
                    <span>© {new Date().getFullYear()} Avalo Labs.</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <a href="https://base.org" target="_blank" rel="noreferrer" className="link-kinetic hover:text-foreground">Base</a>
                    <Link href="/whitepaper" className="link-kinetic hover:text-foreground">Whitepaper</Link>
                    <Link href="/security" className="link-kinetic hover:text-foreground">Seguridad</Link>
                    <Link href="/terms" className="link-kinetic hover:text-foreground">Términos</Link>
                    <Link href="/docs" className="link-kinetic hover:text-foreground">Docs</Link>
                  </div>
                </div>
                <p className="mt-6 font-display italic text-2xl text-muted-foreground/60 transition-colors duration-300 hover:text-primary cursor-default select-none">
                  &ldquo;Tu cripto te avala.&rdquo;
                </p>
              </div>
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}

function NavLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="link-kinetic rounded-md px-3 py-2 text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
    </Link>
  );
}
