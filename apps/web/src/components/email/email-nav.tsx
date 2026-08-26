import Link from "next/link";

const items = [
  ["Visão geral", "/email"],
  ["Contatos", "/email/contacts"],
  ["Campanhas", "/email/campaigns"],
  ["Templates", "/email/templates"],
  ["Automações", "/email/automations"],
  ["Formulários", "/email/forms"],
  ["Transacionais", "/email/transactional"],
  ["Entregabilidade", "/email/observability"],
  ["Operação", "/email/settings"],
] as const;

export function EmailNav() {
  return (
    <nav
      aria-label="Navegação de e-mail marketing"
      className="overflow-x-auto border-b border-border"
    >
      <div className="flex min-w-max gap-1 py-2">
        {items.map(([label, href]) => (
          <Link key={href} href={href} className="rhub-nav-link whitespace-nowrap">
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
