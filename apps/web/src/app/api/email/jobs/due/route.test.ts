import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
vi.mock("@rhub/email", () => ({
  processDueAutomationRuns: vi.fn(),
  processDueEmailCampaigns: vi.fn(),
  readSesConfiguration: vi.fn(),
  SesTransportAdapter: vi.fn(),
}));
vi.mock("@/lib/email-public-request", () => ({
  authorizeEmailEventWebhook: vi.fn(),
}));

import { createClient } from "@supabase/supabase-js";
import { authorizeEmailEventWebhook } from "@/lib/email-public-request";
import { GET } from "./route";

const SENSITIVE_REASON = "recipient@example.com token=super-secret";

describe("/api/email/jobs/due", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CRON_SECRET", "cron-secret");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-secret");
    vi.mocked(authorizeEmailEventWebhook).mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs only the operational event when processing fails", async () => {
    vi.mocked(createClient).mockImplementation(() => {
      throw new Error(SENSITIVE_REASON);
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await GET(
      new Request("http://localhost/api/email/jobs/due", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "job_failed" });
    expect(log).toHaveBeenCalledWith("email_due_job_failed");
    expect(JSON.stringify(log.mock.calls)).not.toContain(SENSITIVE_REASON);
  });
});
