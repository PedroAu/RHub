import Link from 'next/link';
import { LogoutButton } from '@/components/logout-button';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Pular para o conteúdo
      </a>
      <nav className="border-b border-border bg-card" aria-label="Navegação principal">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-6">
            <Link href="/painel" className="shrink-0 text-base font-bold tracking-tight text-foreground">
              RH Cursos Hub
            </Link>
            <div className="hidden min-w-0 items-center gap-1 overflow-x-auto md:flex" role="list">
              <Link href="/painel" className="rhub-nav-link" role="listitem">
                Painel
              </Link>
              <Link href="/analise-historica" className="rhub-nav-link" role="listitem">
                Análise histórica
              </Link>
              <Link href="/catalogo" className="rhub-nav-link" role="listitem">
                Catálogo
              </Link>
              <Link href="/cronograma" className="rhub-nav-link" role="listitem">
                Cronograma
              </Link>
              <Link href="/vendas" className="rhub-nav-link" role="listitem">
                Vendas
              </Link>
              <Link href="/despesas" className="rhub-nav-link" role="listitem">
                Despesas
              </Link>
              <Link href="/capacidade" className="rhub-nav-link" role="listitem">
                Capacidade
              </Link>
              <Link href="/documentos" className="rhub-nav-link" role="listitem">
                Documentos
              </Link>
              <Link href="/email" className="rhub-nav-link" role="listitem">
                E-mail
              </Link>
              <Link href="/painel/roadmap" className="rhub-nav-link" role="listitem">
                Roadmap
              </Link>
            </div>
          </div>
          <LogoutButton />
        </div>
      </nav>
      <main id="main-content" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
