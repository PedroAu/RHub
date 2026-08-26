import { describe, expect, it, vi } from "vitest";
import {
  getEmailTemplate,
  renderEmailDocument,
  resolveTemplateVariables,
  saveEmailTemplateVersion,
} from "../src/templates.ts";

const TEMPLATE_ID = "00000000-0000-4000-8000-000000000001";
const VERSION_ID = "00000000-0000-4000-8000-000000000002";
const OWNER_ID = "00000000-0000-4000-8000-000000000003";

function templateRow(overrides: Record<string, unknown> = {}) {
  return {
    id: TEMPLATE_ID,
    owner_id: OWNER_ID,
    name: "Boas-vindas",
    status: "draft",
    current_version_id: VERSION_ID,
    created_at: "2026-08-21T00:00:00.000Z",
    updated_at: "2026-08-21T00:00:00.000Z",
    ...overrides,
  };
}

function versionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: VERSION_ID,
    template_id: TEMPLATE_ID,
    owner_id: OWNER_ID,
    version: 2,
    status: "draft",
    document: {
      variables: ["{{contact.full_name}}"],
      blocks: [{ type: "text", text: "Olá {{contact.full_name}}" }],
    },
    html: "<!doctype html><html><body><p>Olá</p></body></html>",
    created_at: "2026-08-21T00:00:00.000Z",
    ...overrides,
  };
}

describe("EMAIL-4 templates", () => {
  it("resolves variables with HTML escaping", () => {
    expect(
      resolveTemplateVariables("Olá {{contact.full_name}}", {
        full_name: "<Ana>",
      }),
    ).toBe("Olá &lt;Ana&gt;");
  });

  it("renders the minimum visual blocks and rejects missing variables", () => {
    const html = renderEmailDocument(
      {
        variables: ["{{contact.email}}"],
        blocks: [
          { type: "text", text: "Olá {{contact.email}}" },
          { type: "button", label: "Abrir", href: "https://example.com" },
          { type: "divider" },
          { type: "spacer", height: 20 },
        ],
      },
      { email: "ana@example.com" },
    );
    expect(html).toContain("ana@example.com");
    expect(html).toContain("https://example.com/");
    expect(() =>
      renderEmailDocument(
        {
          variables: ["{{contact.full_name}}"],
          blocks: [{ type: "text", text: "Olá" }],
        },
        {},
      ),
    ).toThrow("template_variable_missing:full_name");
  });

  it("renders configured columns and social links from the authoritative document", () => {
    const html = renderEmailDocument(
      {
        variables: ["{{contact.full_name}}"],
        blocks: [
          {
            type: "columns",
            columns: [
              [{ type: "text", text: "Olá {{contact.full_name}}" }],
              [{ type: "text", text: "Agenda" }],
              [{ type: "text", text: "Contato" }],
            ],
          },
          {
            type: "social",
            links: [
              { label: "LinkedIn", href: "https://linkedin.com/company/rhub" },
              { label: "Instagram", href: "https://instagram.com/rhub" },
            ],
          },
        ],
      },
      { full_name: "Ana" },
    );

    expect(html.match(/<td\b/g)).toHaveLength(3);
    expect(html).toContain("Olá Ana");
    expect(html).toContain("https://linkedin.com/company/rhub");
    expect(html).toContain("https://instagram.com/rhub");
  });

  it("rejects unsafe protocols and active content by schema/rendering", () => {
    expect(() =>
      renderEmailDocument({
        variables: [],
        blocks: [{ type: "button", label: "x", href: "javascript:alert(1)" }],
      }),
    ).toThrow();
    expect(() =>
      renderEmailDocument({
        variables: [],
        blocks: [{ type: "text", text: "<script>alert(1)</script>" }],
      }),
    ).not.toThrow();
    expect(
      renderEmailDocument({
        variables: [],
        blocks: [{ type: "text", text: "<script>alert(1)</script>" }],
      }),
    ).not.toContain("<script>");
  });

  it("reopens the latest persisted authoritative document", async () => {
    const templateSingle = vi.fn(async () => ({
      data: templateRow(),
      error: null,
    }));
    const versionSingle = vi.fn(async () => ({
      data: versionRow(),
      error: null,
    }));
    const chain = (single: () => Promise<unknown>) => ({
      eq() {
        return this;
      },
      order() {
        return this;
      },
      limit() {
        return this;
      },
      single,
    });
    const client = {
      from(table: string) {
        return {
          select() {
            return chain(
              table === "email_template" ? templateSingle : versionSingle,
            );
          },
        };
      },
    };

    const reopened = await getEmailTemplate(TEMPLATE_ID, {
      client: client as never,
      ownerId: OWNER_ID,
    });

    expect(reopened.template.current_version_id).toBe(VERSION_ID);
    expect(reopened.version.document.blocks[0]).toEqual({
      type: "text",
      text: "Olá {{contact.full_name}}",
    });
    expect(versionSingle).toHaveBeenCalledOnce();
  });

  it("promotes a saved draft to the current editable version", async () => {
    const rpc = vi.fn(async () => ({ data: versionRow(), error: null }));
    const client = {
      rpc,
    };

    const saved = await saveEmailTemplateVersion(
      {
        template_id: TEMPLATE_ID,
        name: "Boas-vindas editado",
        document: versionRow().document as never,
      },
      { client: client as never, ownerId: OWNER_ID },
    );

    expect(saved.id).toBe(VERSION_ID);
    expect(rpc).toHaveBeenCalledWith(
      "save_email_template_version",
      expect.objectContaining({
        p_owner_id: OWNER_ID,
        p_template_id: TEMPLATE_ID,
        p_name: "Boas-vindas editado",
      }),
    );
  });
});
