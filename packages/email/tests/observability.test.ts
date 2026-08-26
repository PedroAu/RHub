import { describe, expect, it } from "vitest";
import {
  calculateDeliveryMetrics,
  calculateDeliveryTrends,
  EmailOperationalAlertSchema,
  EmailRetentionResultSchema,
} from "../src/observability.ts";

describe("EMAIL-9 observability", () => {
  it("keeps operational alerts sanitized and typed", () => {
    expect(
      EmailOperationalAlertSchema.parse({
        id: "00000000-0000-4000-8000-000000000001",
        owner_id: "00000000-0000-4000-8000-000000000002",
        kind: "quota",
        severity: "warning",
        message: "Limite atingido",
        details: { used: 15000 },
        created_at: "2026-08-21T00:00:00Z",
      }).details,
    ).toEqual({ used: 15000 });
  });

  it("calcula métricas determinísticas para os estados filtrados", () => {
    expect(
      calculateDeliveryMetrics([
        "delivered",
        "delivered",
        "bounced",
        "failed",
        "queued",
      ]),
    ).toMatchObject({
      total: 5,
      delivered: 2,
      bounced: 1,
      failed: 1,
      queued: 1,
      delivery_rate: 0.5,
      failure_rate: 0.25,
    });
  });

  it("agrupa tendências diárias em ordem cronológica", () => {
    expect(
      calculateDeliveryTrends([
        { status: "failed", created_at: "2026-08-22T10:00:00Z" },
        { status: "delivered", created_at: "2026-08-21T10:00:00Z" },
      ]).map((trend) => [trend.date, trend.total]),
    ).toEqual([
      ["2026-08-21", 1],
      ["2026-08-22", 1],
    ]);
  });

  it("valida o resultado sanitizado e agregado da retenção", () => {
    expect(
      EmailRetentionResultSchema.parse({
        purged_before: "2024-08-21T00:00:00.000Z",
        owners: [
          {
            retention_owner_id: "00000000-0000-4000-8000-000000000002",
            purged_before: "2024-08-21T00:00:00.000Z",
            deliveries_deleted: "4",
            events_deleted: 7,
          },
        ],
      }).owners[0],
    ).toMatchObject({ deliveries_deleted: 4, events_deleted: 7 });
  });
});
