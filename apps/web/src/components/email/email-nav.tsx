"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type EmailNavItem = {
  label: string;
  href: string;
  icon: "grid" | "send" | "users" | "template" | "automation" | "form" | "inbox" | "pulse" | "settings";
};

const sections: { label: string; items: EmailNavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { label: "Visão geral", href: "/email", icon: "grid" },
      { label: "Campanhas", href: "/email/campaigns", icon: "send" },
      { label: "Contatos", href: "/email/contacts", icon: "users" },
    ],
  },
  {
    label: "Construir",
    items: [
      { label: "Templates", href: "/email/templates", icon: "template" },
      { label: "Automações", href: "/email/automations", icon: "automation" },
      { label: "Formulários", href: "/email/forms", icon: "form" },
    ],
  },
  {
    label: "Operação",
    items: [
      { label: "Transacionais", href: "/email/transactional", icon: "inbox" },
      { label: "Entregabilidade", href: "/email/observability", icon: "pulse" },
      { label: "Configurações", href: "/email/settings", icon: "settings" },
    ],
  },
];

function Icon({ name }: { name: EmailNavItem["icon"] }) {
  const paths: Record<EmailNavItem["icon"], string> = {
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    send: "m22 2-7 20-4-9-9-4Z M22 2 11 13",
    users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    template: "M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5",
    automation: "M12 2v4 M12 18v4 M4.93 4.93l2.83 2.83 M16.24 16.24l2.83 2.83 M2 12h4 M18 12h4 M4.93 19.07l2.83-2.83 M16.24 7.76l2.83-2.83 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
    form: "M6 3h12v18H6z M9 7h6 M9 11h6 M9 15h4",
    inbox: "M4 4h16v16H4z M4 13h4l2 3h4l2-3h4",
    pulse: "M3 12h4l2-8 4 16 2-8h6",
    settings: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 1.7-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V20h-2.4v-.2a1.7 1.7 0 0 0-1.03-1.56 1.7 1.7 0 0 0-1.88.34l-.06.06-1.7-1.7.06-.06A1.7 1.7 0 0 0 8.4 15a1.7 1.7 0 0 0-1.56-1.03H6.6v-2.4h.24A1.7 1.7 0 0 0 8.4 10a1.7 1.7 0 0 0-.34-1.88L8 8.06l1.7-1.7.06.06a1.7 1.7 0 0 0 1.88.34A1.7 1.7 0 0 0 12.67 5.2V5h2.4v.2a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 1.7 1.7-.06.06a1.7 1.7 0 0 0-.34 1.88c.26.62.87 1.03 1.56 1.03h.24v2.4h-.24A1.7 1.7 0 0 0 19.4 15Z",
  };
  return <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function isActive(pathname: string, href: string) {
  return href === "/email" ? pathname === href : pathname.startsWith(href);
}

function NavLink({ item, mobile = false }: { item: EmailNavItem; mobile?: boolean }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={mobile
        ? `inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`
        : `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
      {!mobile && active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" /> : null}
    </Link>
  );
}

export function EmailNav() {
  return (
    <>
      <aside className="hidden lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-5" aria-label="Navegação de e-mail marketing">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">✦</span>
            <div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">E-mail Studio</p><p className="text-xs text-muted-foreground">Marketing do RHub</p></div>
          </div>
          <Link href="/email/campaigns#nova-campanha" className="mb-5 flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"><span className="text-base leading-none">+</span> Nova campanha</Link>
          <div className="space-y-5">
            {sections.map((section) => <div key={section.label}><p className="mb-2 px-3 text-[0.65rem] font-bold uppercase tracking-[0.15em] text-muted-foreground">{section.label}</p><div className="space-y-1">{section.items.map((item) => <NavLink key={item.href} item={item} />)}</div></div>)}
          </div>
        </div>
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4"><p className="text-xs font-semibold text-primary">Dica de campanha</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Revise assunto, público e preflight antes de agendar o próximo envio.</p><Link href="/email/observability" className="mt-3 inline-flex text-xs font-semibold text-primary hover:underline">Ver entregabilidade →</Link></div>
      </aside>
      <div className="space-y-3 lg:hidden">
        <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">✦</span><div><p className="text-sm font-bold">E-mail Studio</p><p className="text-xs text-muted-foreground">Marketing do RHub</p></div></div><Link href="/email/campaigns#nova-campanha" className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">+ Nova campanha</Link></div>
        <nav className="-mx-4 flex gap-1 overflow-x-auto border-y border-border px-4 py-2" aria-label="Navegação de e-mail marketing">{sections.flatMap((section) => section.items).map((item) => <NavLink key={item.href} item={item} mobile />)}</nav>
      </div>
    </>
  );
}
