import type { FormEvent } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampaignComposer } from "./campaign-composer";

const mocks = vi.hoisted(() => ({ status: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (value: unknown) => [value, mocks.status],
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function submitCampaign(ok: boolean) {
  let resolveResponse!: (response: unknown) => void;
  const fetchMock = vi.fn(
    () =>
      new Promise((resolve) => {
        resolveResponse = resolve;
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "FormData",
    class {
      get(key: string) {
        return (
          (
            { name: "Campanha", subject: "Novidades" } as Record<string, string>
          )[key] ?? ""
        );
      }
    },
  );
  const reset = vi.fn();
  const event = { preventDefault: vi.fn(), currentTarget: { reset } };
  const component = CampaignComposer({
    templates: [
      {
        id: "template-1",
        versionId: "version-1",
        name: "Newsletter",
        document: { blocks: [] } as never,
      },
    ],
    audiences: { lists: [], tags: [], segments: [] },
  });
  const submission = component.props.onSubmit(
    event as unknown as FormEvent<HTMLFormElement>,
  );
  // React clears currentTarget as soon as the event handler yields.
  Object.assign(event, { currentTarget: null });
  resolveResponse({
    ok,
    json: async () => (ok ? {} : { message: "Campanha inválida." }),
  });
  await submission;
  return { reset, fetchMock };
}

describe("campaign submission", () => {
  it("reports success after React releases the event and refreshes the campaign list", async () => {
    const { reset, fetchMock } = await submitCampaign(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledOnce();
    expect(mocks.status).toHaveBeenCalledWith(
      "Campanha preparada. Revise o preflight antes de enviar.",
    );
    expect(mocks.status).not.toHaveBeenCalledWith(
      "Não foi possível preparar a campanha.",
    );
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
  it("preserves the form and server feedback when saving fails", async () => {
    const { reset } = await submitCampaign(false);
    expect(reset).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.status).toHaveBeenCalledWith("Campanha inválida.");
  });
});
