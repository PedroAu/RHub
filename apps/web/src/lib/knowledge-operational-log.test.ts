import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  logKnowledgeOperationalError,
  logKnowledgeOperationalWarning,
} from "./knowledge-operational-log";

describe("knowledge operational logger", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("emits only the whitelisted error code", () => {
    logKnowledgeOperationalError("knowledge_search_failed");

    expect(console.error).toHaveBeenCalledWith("knowledge_search_failed");
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("emits only the whitelisted warning code", () => {
    logKnowledgeOperationalWarning("knowledge_embedding_fallback");

    expect(console.warn).toHaveBeenCalledWith("knowledge_embedding_fallback");
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
