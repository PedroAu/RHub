import { describe, expect, it } from "vitest";
import {
  TransactionalRequestSchema,
  TransactionalResultSchema,
  transactionalPublicError,
} from "../src/transactional.ts";

describe("EMAIL-8 transactional contract", () => {
  it("requires all five contract fields and a usable idempotency key", () => {
    expect(() =>
      TransactionalRequestSchema.parse({
        event_type: "welcome",
        recipient: "bad",
        template: "bad",
        variables: {},
        idempotency_key: "short",
      }),
    ).toThrow();
    expect(
      TransactionalRequestSchema.parse({
        event_type: "welcome",
        recipient: "user@example.com",
        template: "00000000-0000-4000-8000-000000000001",
        variables: { name: "Ana" },
        idempotency_key: "event-123456",
      }),
    ).toMatchObject({ event_type: "welcome" });
  });

  it("aceita estados posteriores correlacionados do transporte", () => {
    expect(
      TransactionalResultSchema.parse({
        id: "00000000-0000-4000-8000-000000000001",
        owner_id: "00000000-0000-4000-8000-000000000002",
        event_type: "welcome",
        recipient: "user@example.com",
        template_version_id: "00000000-0000-4000-8000-000000000003",
        idempotency_key: "event-123456",
        status: "delivered",
        delivery_id: "00000000-0000-4000-8000-000000000004",
        accepted_at: "2026-08-21T00:00:00.000Z",
        updated_at: "2026-08-21T00:01:00.000Z",
      }).status,
    ).toBe("delivered");
  });

  it("não expõe detalhes internos em erros da API", () => {
    expect(
      transactionalPublicError(new Error("relation secret_table missing")),
    ).toBe("transactional_failed");
    expect(
      transactionalPublicError(
        new Error("transactional_recipient_suppressed:bounced"),
      ),
    ).toBe("recipient_suppressed");
  });
});
