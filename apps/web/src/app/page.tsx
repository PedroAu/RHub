'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        // Se autenticado → vai para o painel
        router.replace('/painel');
      } else {
        // Se não autenticado → vai para login
        router.replace('/login');
      }
    };

    checkAuth();
  }, [router]);

  // Página em carregamento enquanto redireciona
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Carregando...</h1>
        <p className="text-gray-600">Redirecionando para o destino correto.</p>
      </div>
    </div>
  );
}
