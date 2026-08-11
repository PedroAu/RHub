import Link from 'next/link';
import { LogoutButton } from '@/components/logout-button';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <h1 className="text-xl font-bold text-gray-900">RH Cursos Hub</h1>
              <div className="hidden md:flex items-center gap-4 text-sm text-gray-600">
                <Link href="/painel" className="hover:text-gray-900">
                  Painel
                </Link>
                <Link href="/catalogo" className="hover:text-gray-900">
                  Catálogo
                </Link>
                <Link href="/cronograma" className="hover:text-gray-900">
                  Cronograma
                </Link>
                <Link href="/vendas" className="hover:text-gray-900">
                  Vendas
                </Link>
                <Link href="/despesas" className="hover:text-gray-900">
                  Despesas
                </Link>
                <Link href="/capacidade" className="hover:text-gray-900">
                  Capacidade
                </Link>
                <Link href="/documentos" className="hover:text-gray-900">
                  Documentos
                </Link>
                <Link href="/painel/roadmap" className="hover:text-gray-900">
                  Roadmap
                </Link>
              </div>
            </div>
            <LogoutButton />
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
