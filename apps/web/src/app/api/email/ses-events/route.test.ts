import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
vi.mock("@rhub/email", () => ({ processSesEvent: vi.fn() }));
vi.mock("@/lib/email-public-request", () => ({
  authorizeEmailEventWebhook: vi.fn(),
  authorizeSesSnsNotification: vi.fn(),
  isSnsSubscriptionConfirmation: vi.fn(),
  readSnsSubscribeUrl: vi.fn(),
  unwrapSesNotification: vi.fn(),
}));

import {
  authorizeEmailEventWebhook,
  authorizeSesSnsNotification,
  isSnsSubscriptionConfirmation,
  readSnsSubscribeUrl,
  unwrapSesNotification,
} from "@/lib/email-public-request";
import { POST } from "./route";

const SENSITIVE_REASON = "recipient@example.com signature=super-secret";

describe("/api/email/ses-events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("EMAIL_SES_EVENT_WEBHOOK_SECRET", "webhook-secret");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-secret");
    vi.stubEnv(
      "EMAIL_SES_SNS_TOPIC_ARN",
      "arn:aws:sns:sa-east-1:123456789012:rhub-ses-events",
    );
    vi.mocked(authorizeEmailEventWebhook).mockReturnValue(true);
    vi.mocked(authorizeSesSnsNotification).mockResolvedValue(false);
    vi.mocked(isSnsSubscriptionConfirmation).mockReturnValue(false);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs only the operational event when a payload is rejected", async () => {
    vi.mocked(unwrapSesNotification).mockImplementation(() => {
      throw new Error(SENSITIVE_REASON);
    });
    const log = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const response = await POST(
      new Request("http://localhost/api/email/ses-events", {
        method: "POST",
        headers: { authorization: "Bearer webhook-secret" },
        body: JSON.stringify({ Type: "Notification" }),
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "event_invalid" });
    expect(log).toHaveBeenCalledWith("email_ses_event_rejected");
    expect(JSON.stringify(log.mock.calls)).not.toContain(SENSITIVE_REASON);
  });

  it("confirms uma subscription SNS depois da assinatura e do tópico serem validados", async () => {
    vi.mocked(authorizeEmailEventWebhook).mockReturnValue(false);
    vi.mocked(authorizeSesSnsNotification).mockResolvedValue(true);
    vi.mocked(isSnsSubscriptionConfirmation).mockReturnValue(true);
    vi.mocked(readSnsSubscribeUrl).mockReturnValue(
      "https://sns.sa-east-1.amazonaws.com/confirm",
    );
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("confirmed", { status: 200 }));

    const response = await POST(
      new Request("http://localhost/api/email/ses-events", {
        method: "POST",
        body: JSON.stringify({ Type: "SubscriptionConfirmation" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      accepted: true,
      subscription: "confirmed",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://sns.sa-east-1.amazonaws.com/confirm",
      { method: "GET" },
    );
  });
});
