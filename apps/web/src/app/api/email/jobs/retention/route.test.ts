import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));
vi.mock("@rhub/email", () => ({ runEmailRetention: vi.fn() }));
vi.mock("@/lib/email-public-request", () => ({
  authorizeEmailEventWebhook: vi.fn(),
}));

import { runEmailRetention } from "@rhub/email";
import { authorizeEmailEventWebhook } from "@/lib/email-public-request";
import { GET } from "./route";

const SENSITIVE_REASON = "owner@example.com password=super-secret";

describe("/api/email/jobs/retention", () => {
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

  it("logs only the operational event when retention fails", async () => {
    vi.mocked(runEmailRetention).mockRejectedValue(new Error(SENSITIVE_REASON));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await GET(
      new Request("http://localhost/api/email/jobs/retention", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "job_failed" });
    expect(log).toHaveBeenCalledWith("email_retention_job_failed");
    expect(JSON.stringify(log.mock.calls)).not.toContain(SENSITIVE_REASON);
  });
});
