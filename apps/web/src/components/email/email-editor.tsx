"use client";

import { useMemo, useState } from "react";
import {
  renderEmailDocument,
  type EmailBlock,
  type EmailDocument,
} from "@rhub/email/templates";
import {
  buildEmailPreviewVariables,
  getEmailPreviewWidthClass,
  resizeEmailColumns,
  updateEmailColumnText,
  type EmailPreviewDevice,
} from "./email-editor-utils";

type TemplateSummary = { id: string; name: string; status: string };
type EditableBlock = EmailBlock;

const defaultVariables = ["{{contact.full_name}}"];

const initialBlocks: EditableBlock[] = [
  { type: "text", text: "Olá {{contact.full_name}}!" },
  { type: "button", label: "Conheça mais", href: "https://example.com" },
];

export function EmailEditor({
  initialTemplates,
}: {
  initialTemplates: TemplateSummary[];
}) {
  const [name, setName] = useState("");
  const [blocks, setBlocks] = useState<EditableBlock[]>(initialBlocks);
  const [variables, setVariables] = useState<string[]>(defaultVariables);
  const [status, setStatus] = useState<string | null>(null);
  const [templates, setTemplates] = useState(initialTemplates);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(
    null,
  );
  const [loadingTemplateId, setLoadingTemplateId] = useState<string | null>(
    null,
  );
  const [previewDevice, setPreviewDevice] =
    useState<EmailPreviewDevice>("desktop");
  const document = useMemo(() => ({ variables, blocks }), [blocks, variables]);
  const preview = useMemo(() => {
    try {
      return renderEmailDocument(
        document,
        buildEmailPreviewVariables(document.variables),
      );
    } catch {
      return "Pré-visualização indisponível: revise os campos.";
    }
  }, [document]);

  function addBlock(type: EditableBlock["type"]) {
    const additions: Record<EditableBlock["type"], EditableBlock> = {
      text: { type: "text", text: "Novo texto" },
      image: {
        type: "image",
        src: "https://example.com/image.png",
        alt: "Imagem",
      },
      button: { type: "button", label: "Abrir", href: "https://example.com" },
      columns: {
        type: "columns",
        columns: [
          [{ type: "text", text: "Coluna 1" }],
          [{ type: "text", text: "Coluna 2" }],
        ],
      },
      divider: { type: "divider" },
      spacer: { type: "spacer", height: 24 },
      social: {
        type: "social",
        links: [{ label: "Site", href: "https://example.com" }],
      },
    };
    setBlocks((current) => [...current, additions[type]]);
  }

  function updateBlock(index: number, value: EditableBlock) {
    setBlocks((current) =>
      current.map((block, blockIndex) =>
        blockIndex === index ? value : block,
      ),
    );
  }

  function resetEditor() {
    setEditingTemplateId(null);
    setName("");
    setBlocks(initialBlocks);
    setVariables(defaultVariables);
    setStatus("Novo rascunho iniciado.");
  }

  async function openTemplate(templateId: string) {
    setLoadingTemplateId(templateId);
    setStatus("Reabrindo template…");
    try {
      const response = await fetch(`/api/email/templates/${templateId}`);
      if (!response.ok) {
        setStatus("Não foi possível reabrir o template.");
        return;
      }
      const result = (await response.json()) as {
        template: TemplateSummary;
        version: { document: EmailDocument };
      };
      setEditingTemplateId(result.template.id);
      setName(result.template.name);
      setBlocks(result.version.document.blocks);
      setVariables(result.version.document.variables);
      setStatus(`Template “${result.template.name}” reaberto para edição.`);
    } catch {
      setStatus("Não foi possível reabrir o template.");
    } finally {
      setLoadingTemplateId(null);
    }
  }

  async function save() {
    setStatus("Salvando…");
    try {
      const response = await fetch(
        editingTemplateId
          ? `/api/email/templates/${editingTemplateId}`
          : "/api/email/templates",
        {
          method: editingTemplateId ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, document }),
        },
      );
      if (!response.ok) {
        setStatus("Não foi possível salvar o template.");
        return;
      }
      const result = (await response.json()) as {
        template: TemplateSummary;
      };
      setTemplates((current) => [
        result.template,
        ...current.filter((template) => template.id !== result.template.id),
      ]);
      setEditingTemplateId(result.template.id);
      setStatus(
        editingTemplateId
          ? "Nova versão do template salva como rascunho."
          : "Template salvo como rascunho.",
      );
    } catch {
      setStatus("Não foi possível salvar o template.");
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            {editingTemplateId ? "Editando template salvo" : "Novo template"}
          </p>
          {editingTemplateId && (
            <button
              type="button"
              className="rounded border px-3 py-1 text-xs font-medium"
              onClick={resetEditor}
            >
              Criar novo
            </button>
          )}
        </div>
        <label className="block text-sm font-medium">
          Nome do template
          <input
            className="mt-1 w-full rounded border p-2"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Boas-vindas"
          />
        </label>
        <div className="flex flex-wrap gap-2" aria-label="Adicionar bloco">
          {(
            [
              "text",
              "image",
              "button",
              "columns",
              "divider",
              "spacer",
              "social",
            ] as const
          ).map((type) => (
            <button
              type="button"
              key={type}
              className="rounded border px-2 py-1 text-xs"
              onClick={() => addBlock(type)}
            >
              + {type}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {blocks.map((block, index) => (
            <div
              key={`${block.type}-${index}`}
              className="rounded border border-slate-200 p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-500">
                  {block.type}
                </span>
                <button
                  type="button"
                  className="text-xs text-red-600"
                  onClick={() =>
                    setBlocks((current) =>
                      current.filter((_item, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  Remover
                </button>
              </div>
              {block.type === "text" && (
                <textarea
                  className="min-h-24 w-full rounded border p-2 text-sm"
                  value={block.text}
                  onChange={(event) =>
                    updateBlock(index, { ...block, text: event.target.value })
                  }
                />
              )}
              {block.type === "image" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="rounded border p-2 text-sm"
                    aria-label="URL da imagem"
                    value={block.src}
                    onChange={(event) =>
                      updateBlock(index, { ...block, src: event.target.value })
                    }
                  />
                  <input
                    className="rounded border p-2 text-sm"
                    aria-label="Texto alternativo"
                    value={block.alt}
                    onChange={(event) =>
                      updateBlock(index, { ...block, alt: event.target.value })
                    }
                  />
                </div>
              )}
              {block.type === "button" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="rounded border p-2 text-sm"
                    aria-label="Texto do botão"
                    value={block.label}
                    onChange={(event) =>
                      updateBlock(index, {
                        ...block,
                        label: event.target.value,
                      })
                    }
                  />
                  <input
                    className="rounded border p-2 text-sm"
                    aria-label="Link do botão"
                    value={block.href}
                    onChange={(event) =>
                      updateBlock(index, { ...block, href: event.target.value })
                    }
                  />
                </div>
              )}
              {block.type === "spacer" && (
                <input
                  type="number"
                  min={1}
                  max={300}
                  className="rounded border p-2 text-sm"
                  aria-label="Altura do espaçamento"
                  value={block.height}
                  onChange={(event) =>
                    updateBlock(index, {
                      ...block,
                      height: Number(event.target.value),
                    })
                  }
                />
              )}
              {block.type === "divider" && (
                <p className="text-sm text-slate-500">Divisor horizontal</p>
              )}
              {block.type === "columns" && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium">
                    Quantidade de colunas
                    <select
                      className="mt-1 w-full rounded border p-2 text-sm"
                      value={block.columns.length}
                      onChange={(event) =>
                        updateBlock(index, {
                          ...block,
                          columns: resizeEmailColumns(
                            block.columns,
                            Number(event.target.value),
                          ),
                        })
                      }
                    >
                      {[1, 2, 3, 4].map((count) => (
                        <option key={count} value={count}>
                          {count}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {block.columns.map((column, columnIndex) => (
                      <label
                        key={columnIndex}
                        className="block text-sm font-medium"
                      >
                        Conteúdo da coluna {columnIndex + 1}
                        <textarea
                          className="mt-1 min-h-20 w-full rounded border p-2 text-sm"
                          value={column[0]?.text ?? ""}
                          onChange={(event) =>
                            updateBlock(index, {
                              ...block,
                              columns: updateEmailColumnText(
                                block.columns,
                                columnIndex,
                                event.target.value,
                              ),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {block.type === "social" && (
                <div className="space-y-3">
                  {block.links.map((link, linkIndex) => (
                    <div
                      key={linkIndex}
                      className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]"
                    >
                      <input
                        className="rounded border p-2 text-sm"
                        aria-label={`Nome do link social ${linkIndex + 1}`}
                        value={link.label}
                        onChange={(event) => {
                          const links = block.links.map((item, itemIndex) =>
                            itemIndex === linkIndex
                              ? { ...item, label: event.target.value }
                              : item,
                          );
                          updateBlock(index, { ...block, links });
                        }}
                      />
                      <input
                        className="rounded border p-2 text-sm"
                        aria-label={`URL do link social ${linkIndex + 1}`}
                        value={link.href}
                        onChange={(event) => {
                          const links = block.links.map((item, itemIndex) =>
                            itemIndex === linkIndex
                              ? { ...item, href: event.target.value }
                              : item,
                          );
                          updateBlock(index, { ...block, links });
                        }}
                      />
                      <button
                        type="button"
                        className="text-xs text-red-600"
                        onClick={() =>
                          updateBlock(index, {
                            ...block,
                            links: block.links.filter(
                              (_item, itemIndex) => itemIndex !== linkIndex,
                            ),
                          })
                        }
                      >
                        Remover link
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={block.links.length >= 10}
                    className="rounded border px-3 py-1 text-xs disabled:opacity-50"
                    onClick={() =>
                      updateBlock(index, {
                        ...block,
                        links: [
                          ...block.links,
                          {
                            label: "Rede social",
                            href: "https://example.com",
                          },
                        ],
                      })
                    }
                  >
                    Adicionar link social
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          className="rounded bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          disabled={!name.trim() || !blocks.length}
          onClick={save}
        >
          {editingTemplateId ? "Salvar nova versão" : "Salvar rascunho"}
        </button>
        {status && (
          <p className="text-sm text-slate-600" role="status">
            {status}
          </p>
        )}
      </div>
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Preview responsivo</h2>
          <span className="text-xs text-slate-500">
            variáveis resolvidas com exemplo
          </span>
        </div>
        <div className="flex gap-2" aria-label="Dispositivo do preview">
          {(["desktop", "mobile"] as const).map((device) => (
            <button
              type="button"
              key={device}
              aria-pressed={previewDevice === device}
              className={`rounded border px-3 py-1 text-xs font-medium ${
                previewDevice === device
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "bg-white text-slate-700"
              }`}
              onClick={() => setPreviewDevice(device)}
            >
              {device === "desktop" ? "Desktop" : "Mobile"}
            </button>
          ))}
        </div>
        <div
          className={`mx-auto w-full transition-[max-width] ${getEmailPreviewWidthClass(previewDevice)}`}
          data-preview-device={previewDevice}
        >
          <iframe
            title={`Pré-visualização do e-mail em ${previewDevice}`}
            className="h-96 w-full rounded border bg-white"
            srcDoc={preview}
          />
        </div>
        <div>
          <h2 className="font-semibold">Templates salvos</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {templates.map((template) => (
              <li
                key={template.id}
                className="flex items-center justify-between gap-3"
              >
                <span>
                  {template.name}{" "}
                  <span className="text-slate-500">({template.status})</span>
                </span>
                <button
                  type="button"
                  className="rounded border px-2 py-1 text-xs font-medium disabled:opacity-50"
                  disabled={loadingTemplateId === template.id}
                  onClick={() => openTemplate(template.id)}
                >
                  {loadingTemplateId === template.id ? "Reabrindo…" : "Editar"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
