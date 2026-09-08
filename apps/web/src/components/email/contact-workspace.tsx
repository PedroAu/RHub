"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  DynamicSegment,
  EmailContact,
  EmailNamedAudience,
} from "@rhub/email";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  SectionHeader,
  StatusBadge,
  Surface,
} from "@/components/ui/layout";
import { emailStatusTone, formatDate } from "./email-format";

type Tab = "contacts" | "lists" | "tags" | "segments" | "imports";
type ContactDetails = {
  contact: EmailContact;
  lists: string[];
  tags: string[];
};
type AudienceData = {
  lists: EmailNamedAudience[];
  tags: EmailNamedAudience[];
  segments: DynamicSegment[];
};
type SegmentRule = {
  field: string;
  operator: "eq" | "neq" | "contains" | "exists";
  value?: unknown;
};
type ImportReport = {
  imported: number;
  updated: number;
  duplicates: number;
  rejected: number;
  rejected_rows: { row: number; reason: string }[];
};

const tabs: { key: Tab; label: string }[] = [
  { key: "contacts", label: "Contatos" },
  { key: "lists", label: "Listas" },
  { key: "tags", label: "Tags" },
  { key: "segments", label: "Segmentos" },
  { key: "imports", label: "Importações" },
];

const ruleFields = [
  ["status", "Status do contato"],
  ["origin", "Origem"],
  ["consent.granted", "Consentimento concedido"],
  ["preferences.newsletter", "Preferência: newsletter"],
  ["events.open", "Abriu uma campanha"],
  ["events.click", "Clicou em uma campanha"],
] as const;

function names(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function apiMessage(payload: unknown) {
  if (!payload || typeof payload !== "object")
    return "Não foi possível concluir a operação.";
  const error = (
    payload as { error?: { message?: unknown }; message?: unknown }
  ).error;
  if (typeof error?.message === "string") return error.message;
  const message = (payload as { message?: unknown }).message;
  return typeof message === "string"
    ? message
    : "Não foi possível concluir a operação.";
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(apiMessage(payload));
  return payload as T;
}

function textValue(value: unknown) {
  if (typeof value === "boolean") return String(value);
  if (typeof value === "number") return String(value);
  return typeof value === "string" ? value : "";
}

function toRuleValue(value: string) {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value !== "" && Number.isFinite(Number(value))) return Number(value);
  return value;
}

function localDateTime(value: string | undefined) {
  return value ? new Date(value).toISOString().slice(0, 16) : "";
}

export function ContactWorkspace() {
  const [tab, setTab] = useState<Tab>("contacts");
  const [contacts, setContacts] = useState<EmailContact[]>([]);
  const [audiences, setAudiences] = useState<AudienceData>({
    lists: [],
    tags: [],
    segments: [],
  });
  const [status, setStatus] = useState("active");
  const [list, setList] = useState("");
  const [tag, setTag] = useState("");
  const [segment, setSegment] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<ContactDetails | "new" | null>(null);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  const refreshAudiences = useCallback(async () => {
    const data = await requestJson<AudienceData>("/api/email/audiences");
    setAudiences(data);
  }, []);

  const refreshContacts = useCallback(async () => {
    const params = new URLSearchParams({ limit: "250" });
    if (status) params.set("status", status);
    if (list) params.set("list", list);
    if (tag) params.append("tag", tag);
    if (segment) params.set("dynamic_segment_id", segment);
    const data = await requestJson<{ contacts: EmailContact[] }>(
      `/api/email/contacts?${params}`,
    );
    setContacts(data.contacts);
  }, [list, segment, status, tag]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([refreshContacts(), refreshAudiences()]);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível carregar a audiência.",
      );
    } finally {
      setLoading(false);
    }
  }, [refreshAudiences, refreshContacts]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visibleContacts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return contacts;
    return contacts.filter((contact) =>
      [contact.full_name, contact.email, contact.origin]
        .filter(Boolean)
        .some((value) =>
          String(value).toLocaleLowerCase("pt-BR").includes(term),
        ),
    );
  }, [contacts, search]);

  const activeCount = contacts.filter(
    (contact) => contact.status === "active",
  ).length;
  const consentedCount = contacts.filter(
    (contact) => contact.consent.granted,
  ).length;

  async function startEdit(contact: EmailContact) {
    try {
      const data = await requestJson<ContactDetails>(
        `/api/email/contacts/${contact.id}`,
      );
      setEditor(data);
      setNotice(null);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir o contato.",
      );
    }
  }

  async function removeContact(contact: EmailContact) {
    if (!window.confirm(`Excluir ${contact.email} da audiência?`)) return;
    try {
      await requestJson(`/api/email/contacts/${contact.id}`, {
        method: "DELETE",
      });
      setNotice("Contato removido da audiência.");
      await refreshContacts();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível excluir o contato.",
      );
    }
  }

  return (
    <div className="space-y-5">
      <nav
        aria-label="Seções da audiência"
        className="flex gap-1 overflow-x-auto border-b border-border pb-px"
      >
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-current={tab === item.key ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold transition ${tab === item.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {notice ? (
        <div
          role="status"
          className="flex items-start justify-between gap-4 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-foreground"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fechar mensagem"
            className="text-muted-foreground hover:text-foreground"
          >
            ×
          </button>
        </div>
      ) : null}
      {tab === "contacts" ? (
        <ContactsTab
          contacts={visibleContacts}
          audiences={audiences}
          loading={loading}
          status={status}
          list={list}
          tag={tag}
          segment={segment}
          search={search}
          setStatus={setStatus}
          setList={setList}
          setTag={setTag}
          setSegment={setSegment}
          setSearch={setSearch}
          setEditor={setEditor}
          startEdit={startEdit}
          removeContact={removeContact}
          activeCount={activeCount}
          consentedCount={consentedCount}
        />
      ) : null}
      {tab === "lists" ? (
        <NamedAudienceTab
          type="list"
          items={audiences.lists}
          onChanged={refresh}
          onNotice={setNotice}
        />
      ) : null}
      {tab === "tags" ? (
        <NamedAudienceTab
          type="tag"
          items={audiences.tags}
          onChanged={refresh}
          onNotice={setNotice}
        />
      ) : null}
      {tab === "segments" ? (
        <SegmentsTab
          segments={audiences.segments}
          onChanged={refresh}
          onNotice={setNotice}
        />
      ) : null}
      {tab === "imports" ? (
        <ImportTab
          report={importReport}
          onReport={setImportReport}
          onChanged={refresh}
          onNotice={setNotice}
        />
      ) : null}
      {editor ? (
        <ContactEditor
          editor={editor}
          audiences={audiences}
          onClose={() => setEditor(null)}
          onChanged={async (message) => {
            setEditor(null);
            setNotice(message);
            await refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ContactsTab(props: {
  contacts: EmailContact[];
  audiences: AudienceData;
  loading: boolean;
  status: string;
  list: string;
  tag: string;
  segment: string;
  search: string;
  setStatus: (value: string) => void;
  setList: (value: string) => void;
  setTag: (value: string) => void;
  setSegment: (value: string) => void;
  setSearch: (value: string) => void;
  setEditor: (editor: "new") => void;
  startEdit: (contact: EmailContact) => void;
  removeContact: (contact: EmailContact) => void;
  activeCount: number;
  consentedCount: number;
}) {
  return (
    <>
      <section
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Resumo da audiência"
      >
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Nesta visualização
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {props.contacts.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            contatos encontrados
          </p>
        </Surface>
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Ativos
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
            {props.activeCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            elegíveis conforme status
          </p>
        </Surface>
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Consentimento
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {props.consentedCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            com consentimento registrado
          </p>
        </Surface>
      </section>
      <Surface className="p-5">
        <SectionHeader
          title="Sua audiência"
          description="Encontre, filtre e mantenha os contatos que podem receber campanhas."
          actions={
            <Button size="sm" onClick={() => props.setEditor("new")}>
              + Adicionar contato
            </Button>
          }
        />
        <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_repeat(4,10rem)]">
          <label className="text-sm font-medium">
            Buscar
            <input
              value={props.search}
              onChange={(event) => props.setSearch(event.target.value)}
              className="rhub-control mt-1 w-full"
              placeholder="Nome, e-mail ou origem"
            />
          </label>
          <label className="text-sm font-medium">
            Status
            <select
              value={props.status}
              onChange={(event) => props.setStatus(event.target.value)}
              className="rhub-control mt-1 w-full"
            >
              <option value="">Todos</option>
              <option value="active">Ativo</option>
              <option value="unsubscribed">Descadastrado</option>
              <option value="suppressed">Suprimido</option>
              <option value="bounced">Bounce</option>
              <option value="complained">Complaint</option>
              <option value="archived">Arquivado</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Lista
            <select
              value={props.list}
              onChange={(event) => props.setList(event.target.value)}
              className="rhub-control mt-1 w-full"
            >
              <option value="">Todas</option>
              {props.audiences.lists.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Tag
            <select
              value={props.tag}
              onChange={(event) => props.setTag(event.target.value)}
              className="rhub-control mt-1 w-full"
            >
              <option value="">Todas</option>
              {props.audiences.tags.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Segmento
            <select
              value={props.segment}
              onChange={(event) => props.setSegment(event.target.value)}
              className="rhub-control mt-1 w-full"
            >
              <option value="">Todos</option>
              {props.audiences.segments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Surface>
      <Surface className="overflow-hidden">
        {props.loading ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            Carregando contatos…
          </p>
        ) : props.contacts.length === 0 ? (
          <EmptyState
            title="Nenhum contato encontrado"
            description="Ajuste os filtros, importe um CSV ou cadastre o primeiro contato."
            className="px-5 py-12"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Contato
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Origem
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Status
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Consentimento
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Atualizado
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {props.contacts.map((contact) => (
                  <tr
                    key={contact.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold">
                        {contact.full_name || "Sem nome"}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {contact.email}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-sm">{contact.origin}</td>
                    <td className="px-4 py-4">
                      <StatusBadge tone={emailStatusTone(contact.status)}>
                        {contact.status}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-4 text-sm">
                      {contact.consent.granted ? "Concedido" : "Pendente"}
                    </td>
                    <td className="px-4 py-4 text-sm text-muted-foreground">
                      {formatDate(contact.updated_at)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => props.startEdit(contact)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => props.removeContact(contact)}
                        >
                          Excluir
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>
    </>
  );
}

function ContactEditor({
  editor,
  audiences,
  onClose,
  onChanged,
}: {
  editor: ContactDetails | "new";
  audiences: AudienceData;
  onClose: () => void;
  onChanged: (message: string) => void;
}) {
  const current = editor === "new" ? null : editor;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    const granted = data.get("consent_granted") === "on";
    if (!granted) {
      setError("Registre o consentimento antes de salvar este contato.");
      setSaving(false);
      return;
    }
    const capturedAt = String(data.get("captured_at") ?? "");
    const body = {
      email: String(data.get("email") ?? ""),
      full_name: String(data.get("full_name") ?? ""),
      origin: String(data.get("origin") ?? ""),
      status: String(data.get("status") ?? "active"),
      consent: {
        granted,
        source: String(data.get("consent_source") ?? ""),
        method: String(data.get("consent_method") ?? ""),
        ...(capturedAt
          ? { captured_at: new Date(capturedAt).toISOString() }
          : {}),
      },
      lists: names(data.get("lists")),
      tags: names(data.get("tags")),
    };
    try {
      await requestJson(
        current
          ? `/api/email/contacts/${current.contact.id}`
          : "/api/email/contacts",
        {
          method: current ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      await onChanged(
        current ? "Contato atualizado." : "Contato adicionado à audiência.",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar o contato.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Surface className="border-primary/30 p-5">
      <SectionHeader
        title={current ? "Editar contato" : "Adicionar contato"}
        description="A origem e a evidência de consentimento são obrigatórias para preservar a governança da audiência."
        actions={
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fechar
          </Button>
        }
      />
      <form onSubmit={submit} className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          E-mail
          <input
            name="email"
            type="email"
            required
            defaultValue={current?.contact.email}
            className="rhub-control mt-1 w-full"
          />
        </label>
        <label className="text-sm font-medium">
          Nome
          <input
            name="full_name"
            defaultValue={current?.contact.full_name ?? ""}
            className="rhub-control mt-1 w-full"
          />
        </label>
        <label className="text-sm font-medium">
          Origem
          <input
            name="origin"
            required
            defaultValue={current?.contact.origin ?? "manual"}
            className="rhub-control mt-1 w-full"
            placeholder="Ex.: evento presencial"
          />
        </label>
        <label className="text-sm font-medium">
          Status
          <select
            name="status"
            defaultValue={current?.contact.status ?? "active"}
            className="rhub-control mt-1 w-full"
          >
            <option value="active">Ativo</option>
            <option value="archived">Arquivado</option>
            <option value="unsubscribed">Descadastrado</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          Listas
          <input
            name="lists"
            defaultValue={current?.lists.join(", ") ?? ""}
            className="rhub-control mt-1 w-full"
            placeholder={
              audiences.lists.map((item) => item.name).join(", ") ||
              "Ex.: Clientes, Evento 2026"
            }
          />
        </label>
        <label className="text-sm font-medium">
          Tags
          <input
            name="tags"
            defaultValue={current?.tags.join(", ") ?? ""}
            className="rhub-control mt-1 w-full"
            placeholder={
              audiences.tags.map((item) => item.name).join(", ") ||
              "Ex.: lead, vip"
            }
          />
        </label>
        <fieldset className="rounded-xl border border-border p-4 md:col-span-2">
          <legend className="px-1 text-sm font-semibold">Consentimento</legend>
          <div className="mt-2 grid gap-4 md:grid-cols-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                name="consent_granted"
                type="checkbox"
                defaultChecked={current?.contact.consent.granted ?? false}
              />{" "}
              Consentimento para comunicação registrado
            </label>
            <label className="text-sm font-medium">
              Fonte
              <input
                name="consent_source"
                required
                defaultValue={current?.contact.consent.source ?? ""}
                className="rhub-control mt-1 w-full"
                placeholder="Ex.: formulário do site"
              />
            </label>
            <label className="text-sm font-medium">
              Método
              <input
                name="consent_method"
                required
                defaultValue={current?.contact.consent.method ?? ""}
                className="rhub-control mt-1 w-full"
                placeholder="Ex.: checkbox"
              />
            </label>
            <label className="text-sm font-medium">
              Data de captura (opcional)
              <input
                name="captured_at"
                type="datetime-local"
                defaultValue={localDateTime(
                  current?.contact.consent.captured_at,
                )}
                className="rhub-control mt-1 w-full"
              />
            </label>
          </div>
        </fieldset>
        {error ? (
          <p role="alert" className="text-sm text-danger md:col-span-2">
            {error}
          </p>
        ) : null}
        <div className="flex gap-3 md:col-span-2">
          <Button type="submit" isLoading={saving}>
            {current ? "Salvar alterações" : "Adicionar contato"}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </form>
    </Surface>
  );
}

function NamedAudienceTab({
  type,
  items,
  onChanged,
  onNotice,
}: {
  type: "list" | "tag";
  items: EmailNamedAudience[];
  onChanged: () => Promise<void>;
  onNotice: (value: string) => void;
}) {
  const label = type === "list" ? "lista" : "tag";
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  );
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    setCreating(true);
    try {
      await requestJson("/api/email/audiences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type, name: data.get("name") }),
      });
      formElement.reset();
      onNotice(`${label[0].toUpperCase()}${label.slice(1)} criada.`);
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : `Não foi possível criar a ${label}.`,
      );
    } finally {
      setCreating(false);
    }
  }
  async function remove(id: string, name: string) {
    if (!window.confirm(`Remover ${label} “${name}”?`)) return;
    try {
      await requestJson(`/api/email/audiences?type=${type}&id=${id}`, {
        method: "DELETE",
      });
      onNotice(`${label[0].toUpperCase()}${label.slice(1)} removida.`);
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : `Não foi possível remover a ${label}.`,
      );
    }
  }
  async function rename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const data = new FormData(event.currentTarget);
    try {
      await requestJson("/api/email/audiences", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type, id: editing.id, name: data.get("name") }),
      });
      setEditing(null);
      onNotice(`${label[0].toUpperCase()}${label.slice(1)} atualizada.`);
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : `Não foi possível atualizar a ${label}.`,
      );
    }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Surface className="p-5">
        <SectionHeader
          title={type === "list" ? "Listas" : "Tags"}
          description={
            type === "list"
              ? "Grupos estáticos para organizar e selecionar a audiência."
              : "Etiquetas cumulativas para classificar contatos rapidamente."
          }
        />
        <div className="mt-5 space-y-2">
          {items.length ? (
            items.map((item) => (
              <article
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-border px-4 py-3"
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
                  aria-hidden="true"
                >
                  {type === "list" ? "≡" : "#"}
                </span>
                {editing?.id === item.id ? (
                  <form onSubmit={rename} className="flex min-w-0 flex-1 gap-2">
                    <label className="sr-only" htmlFor={`audience-${item.id}`}>
                      Nome da {label}
                    </label>
                    <input
                      id={`audience-${item.id}`}
                      name="name"
                      required
                      maxLength={type === "list" ? 120 : 80}
                      defaultValue={editing.name}
                      className="rhub-control h-9 min-w-0 flex-1"
                    />
                    <Button type="submit" size="sm">
                      Salvar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(null)}
                    >
                      Cancelar
                    </Button>
                  </form>
                ) : (
                  <>
                    <p className="min-w-0 flex-1 truncate font-semibold">
                      {item.name}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setEditing({ id: item.id, name: item.name })
                      }
                    >
                      Renomear
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => remove(item.id, item.name)}
                    >
                      Remover
                    </Button>
                  </>
                )}
              </article>
            ))
          ) : (
            <EmptyState
              title={`Nenhuma ${label} criada`}
              description={`Crie a primeira ${label} para começar a organizar sua audiência.`}
            />
          )}
        </div>
      </Surface>
      <Surface className="h-fit p-5">
        <h2 className="text-base font-bold">Criar {label}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Use um nome claro para encontrar esse público ao preparar campanhas.
        </p>
        <form onSubmit={create} className="mt-5 space-y-3">
          <label className="text-sm font-medium">
            Nome
            <input
              name="name"
              required
              maxLength={type === "list" ? 120 : 80}
              className="rhub-control mt-1 w-full"
              placeholder={
                type === "list" ? "Ex.: Clientes ativos" : "Ex.: vip"
              }
            />
          </label>
          <Button type="submit" isLoading={creating}>
            Criar {label}
          </Button>
        </form>
      </Surface>
    </div>
  );
}

function SegmentsTab({
  segments,
  onChanged,
  onNotice,
}: {
  segments: DynamicSegment[];
  onChanged: () => Promise<void>;
  onNotice: (value: string) => void;
}) {
  const [rules, setRules] = useState<SegmentRule[]>([
    { field: "status", operator: "eq", value: "active" },
  ]);
  const [creating, setCreating] = useState(false);
  function updateRule(index: number, changes: Partial<SegmentRule>) {
    setRules((current) =>
      current.map((rule, position) =>
        position === index ? { ...rule, ...changes } : rule,
      ),
    );
  }
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const data = new FormData(formElement);
    setCreating(true);
    try {
      await requestJson("/api/email/audiences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type: "segment",
          name: data.get("name"),
          definition: { all: rules },
        }),
      });
      onNotice("Segmento criado. A audiência será recalculada quando usada.");
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível criar o segmento.",
      );
    } finally {
      setCreating(false);
    }
  }
  async function remove(id: string, name: string) {
    if (!window.confirm(`Remover o segmento “${name}”?`)) return;
    try {
      await requestJson(`/api/email/audiences?type=segment&id=${id}`, {
        method: "DELETE",
      });
      onNotice("Segmento removido.");
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível remover o segmento.",
      );
    }
  }
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_28rem]">
      <Surface className="p-5">
        <SectionHeader
          title="Segmentos dinâmicos"
          description="Públicos salvos que são calculados com os dados atuais, sem criar cópias dos contatos."
        />
        <div className="mt-5 space-y-3">
          {segments.length ? (
            segments.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-border p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{item.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.definition.all.length
                        ? item.definition.all
                            .map(
                              (rule) =>
                                `${rule.field} ${rule.operator}${rule.value !== undefined ? ` ${textValue(rule.value)}` : ""}`,
                            )
                            .join(" e ")
                        : "Todos os contatos"}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(item.id, item.name)}
                  >
                    Remover
                  </Button>
                </div>
              </article>
            ))
          ) : (
            <EmptyState
              title="Nenhum segmento salvo"
              description="Crie um segmento para reutilizar filtros de audiência nas campanhas."
            />
          )}
        </div>
      </Surface>
      <Surface className="h-fit p-5">
        <h2 className="text-base font-bold">Novo segmento</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Todas as regras precisam ser verdadeiras para incluir o contato.
        </p>
        <form onSubmit={create} className="mt-5 space-y-4">
          <label className="text-sm font-medium">
            Nome
            <input
              name="name"
              required
              maxLength={120}
              className="rhub-control mt-1 w-full"
              placeholder="Ex.: Engajados este mês"
            />
          </label>
          <div className="space-y-3">
            {rules.map((rule, index) => (
              <div
                key={`${rule.field}-${index}`}
                className="grid gap-2 rounded-lg border border-border p-3"
              >
                <label className="text-xs font-semibold">
                  Campo
                  <select
                    value={rule.field}
                    onChange={(event) =>
                      updateRule(index, { field: event.target.value })
                    }
                    className="rhub-control mt-1 w-full"
                  >
                    {ruleFields.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Operador
                  <select
                    value={rule.operator}
                    onChange={(event) =>
                      updateRule(index, {
                        operator: event.target.value as SegmentRule["operator"],
                      })
                    }
                    className="rhub-control mt-1 w-full"
                  >
                    <option value="eq">é igual a</option>
                    <option value="neq">não é igual a</option>
                    <option value="contains">contém</option>
                    <option value="exists">existe</option>
                  </select>
                </label>
                {rule.operator !== "exists" ? (
                  <label className="text-xs font-semibold">
                    Valor
                    <input
                      value={textValue(rule.value)}
                      onChange={(event) =>
                        updateRule(index, {
                          value: toRuleValue(event.target.value),
                        })
                      }
                      className="rhub-control mt-1 w-full"
                      placeholder="Ex.: active, true ou origem"
                    />
                  </label>
                ) : null}
                {rules.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRules((current) =>
                        current.filter((_, position) => position !== index),
                      )
                    }
                  >
                    Remover regra
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setRules((current) => [
                ...current,
                { field: "origin", operator: "eq", value: "" },
              ])
            }
          >
            + Adicionar regra
          </Button>
          <Button type="submit" isLoading={creating}>
            Salvar segmento
          </Button>
        </form>
      </Surface>
    </div>
  );
}

function ImportTab({
  report,
  onReport,
  onChanged,
  onNotice,
}: {
  report: ImportReport | null;
  onReport: (report: ImportReport | null) => void;
  onChanged: () => Promise<void>;
  onNotice: (value: string) => void;
}) {
  const [importing, setImporting] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!(form.get("file") instanceof File)) {
      onNotice("Escolha um arquivo CSV para importar.");
      return;
    }
    setImporting(true);
    try {
      const data = await requestJson<typeof report>(
        "/api/email/contacts/import",
        { method: "POST", body: form },
      );
      onReport(data);
      onNotice("Importação concluída.");
      await onChanged();
    } catch (error) {
      onNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível importar o CSV.",
      );
    } finally {
      setImporting(false);
    }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Surface className="p-5">
        <SectionHeader
          title="Importar contatos"
          description="Envie um CSV e receba um relatório antes de usar a audiência em campanhas."
        />
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label
            htmlFor="contacts-csv-file"
            className="block rounded-xl border border-dashed border-border p-5 text-sm font-medium"
          >
            Arquivo CSV
            <input
              id="contacts-csv-file"
              name="file"
              type="file"
              accept=".csv,text/csv"
              required
              className="mt-3 block w-full text-sm"
            />
          </label>
          <div className="flex items-start gap-2 text-sm">
            <input
              id="contacts-update-existing"
              name="updateExisting"
              type="checkbox"
              value="true"
              className="mt-0.5"
            />
            <label htmlFor="contacts-update-existing">
              <strong>Atualizar contatos existentes</strong>
              <br />
              <span className="text-muted-foreground">
                Sem esta opção, e-mails repetidos são contados como duplicados e
                não são alterados.
              </span>
            </label>
          </div>
          <Button type="submit" isLoading={importing}>
            Importar CSV
          </Button>
        </form>
        {report ? (
          <div className="mt-6 rounded-xl bg-muted/50 p-4">
            <h3 className="font-semibold">Resultado da última importação</h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Importados</dt>
                <dd className="font-bold">{report.imported}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Atualizados</dt>
                <dd className="font-bold">{report.updated}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Duplicados</dt>
                <dd className="font-bold">{report.duplicates}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Rejeitados</dt>
                <dd className="font-bold">{report.rejected}</dd>
              </div>
            </dl>
            {report.rejected_rows.length ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Linhas rejeitadas:{" "}
                {report.rejected_rows
                  .map((item) => `${item.row} (${item.reason})`)
                  .join(", ")}
              </p>
            ) : null}
          </div>
        ) : null}
      </Surface>
      <Surface className="h-fit p-5">
        <h2 className="text-base font-bold">Formato esperado</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Use as colunas <code>email</code>, <code>nome</code>,{" "}
          <code>origem</code> e <code>consentimento</code>. Listas e tags
          aceitam valores separados por <code>|</code> ou <code>;</code>.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Também são aceitas <code>listas</code>, <code>etiquetas</code>,{" "}
          <code>consent_source</code> e <code>consent_method</code>. O
          consentimento precisa ser <code>sim</code>, <code>true</code> ou{" "}
          <code>1</code>.
        </p>
      </Surface>
    </div>
  );
}
