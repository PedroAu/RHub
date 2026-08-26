import { describe, expect, it, vi } from "vitest";
import { parseEmailCliArgs, runEmailCli } from "../src/cli.ts";

describe("EMAIL CLI parser", () => {
  it("supports nested commands and boolean switches", () => {
    expect(
      parseEmailCliArgs([
        "contacts",
        "import-csv",
        "--file",
        "contacts.csv",
        "--update-existing",
      ]),
    ).toEqual({
      group: "contacts",
      command: "import-csv",
      flags: { file: "contacts.csv", "update-existing": true },
    });
  });

  it("supports equals syntax", () => {
    expect(
      parseEmailCliArgs([
        "contacts",
        "list",
        "--status=active",
        "--tags=lead|vip",
      ]),
    ).toEqual({
      group: "contacts",
      command: "list",
      flags: { status: "active", tags: "lead|vip" },
    });
  });

  it("parses automation runner commands", () => {
    expect(
      parseEmailCliArgs(["automations", "process-due", "--limit", "25"]),
    ).toEqual({
      group: "automations",
      command: "process-due",
      flags: { limit: "25" },
    });
  });

  it("expõe a timeline completa de automações por contato", async () => {
    const listAutomationRunsByContact = vi.fn().mockResolvedValue([
      {
        id: "00000000-0000-4000-8000-000000000001",
        contact_id: "00000000-0000-4000-8000-000000000002",
        timeline: [{ event: "triggered" }],
      },
    ]);
    const output: string[] = [];
    await runEmailCli(
      [
        "automations",
        "timeline",
        "--contact-id",
        "00000000-0000-4000-8000-000000000002",
      ],
      {
        client: {} as never,
        ownerId: "00000000-0000-4000-8000-000000000003",
        operations: { listAutomationRunsByContact } as never,
        write: (value) => output.push(value),
      },
    );
    expect(listAutomationRunsByContact).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000002",
      {
        client: {},
        ownerId: "00000000-0000-4000-8000-000000000003",
      },
    );
    expect(output.join("")).toContain('"timeline"');
  });

  it("parses scheduled campaign runner commands", () => {
    expect(
      parseEmailCliArgs(["campaigns", "process-due", "--limit=10"]),
    ).toEqual({
      group: "campaigns",
      command: "process-due",
      flags: { limit: "10" },
    });
  });

  it("expõe descadastro explícito por contato", () => {
    expect(
      parseEmailCliArgs([
        "contacts",
        "unsubscribe",
        "--id",
        "00000000-0000-4000-8000-000000000001",
      ]),
    ).toEqual({
      group: "contacts",
      command: "unsubscribe",
      flags: { id: "00000000-0000-4000-8000-000000000001" },
    });
  });

  it("encaminha o descadastro ao service layer autenticado", async () => {
    const unsubscribe = vi.fn().mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000001",
      status: "unsubscribed",
    });
    await runEmailCli(
      [
        "contacts",
        "unsubscribe",
        "--id",
        "00000000-0000-4000-8000-000000000001",
      ],
      {
        client: {} as never,
        ownerId: "00000000-0000-4000-8000-000000000002",
        operations: { unsubscribe } as never,
        write: () => undefined,
      },
    );
    expect(unsubscribe).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001",
      {
        client: {},
        ownerId: "00000000-0000-4000-8000-000000000002",
      },
    );
  });

  it("parses isolated campaign test sends", () => {
    expect(
      parseEmailCliArgs([
        "campaigns",
        "test-send",
        "--id",
        "00000000-0000-4000-8000-000000000001",
        "--contact-ids",
        "00000000-0000-4000-8000-000000000002",
      ]).command,
    ).toBe("test-send");
  });

  it("reopens a persisted template through the CLI contract", async () => {
    const getTemplate = vi.fn().mockResolvedValue({
      template: { id: "00000000-0000-4000-8000-000000000001" },
      version: { version: 2, document: { variables: [], blocks: [] } },
    });
    const output: string[] = [];

    await runEmailCli(
      [
        "templates",
        "get",
        "--template-id",
        "00000000-0000-4000-8000-000000000001",
      ],
      {
        client: {} as never,
        operations: { getTemplate } as never,
        write: (value) => output.push(value),
      },
    );

    expect(getTemplate).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000001",
      { client: {}, ownerId: undefined },
    );
    expect(output.join("")).toContain('"version": 2');
  });
});
