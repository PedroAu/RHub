"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        // Se autenticado → vai para o painel
        router.replace("/painel");
      } else {
        // Se não autenticado → vai para login
        router.replace("/login");
      }
    };

    checkAuth();
  }, [router]);

  // Página em carregamento enquanto redireciona
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4" role="status" aria-live="polite">
      <div className="text-center">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" aria-hidden="true" />
        <h1 className="text-lg font-semibold text-foreground">Carregando…</h1>
        <p className="mt-1 text-sm text-muted-foreground">Redirecionando para o destino correto.</p>
      </div>
    </main>
  );
}
