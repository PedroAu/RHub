import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runIngestion } from "../src/publisher";
import {
  searchFacts,
  searchKnowledge,
  validateWarehouseFact,
} from "../src/repository";
import {
  approvePurge,
  executeDocumentPurge,
  executePurge,
  requestPurge,
} from "../src/purge";
import { buildPilotReport } from "../src/pilot-report";

const integration = process.env.EPIC6_INTEGRATION === "1";
const describeIntegration = integration ? describe : describe.skip;

describeIntegration("Epic 6 Supabase local integration", () => {
  it("publishes a document, chunks and facts idempotently through service role", async () => {
    const root = await mkdtemp(
      path.join(os.tmpdir(), "rhub-epic6-integration-"),
    );
    const historicalRoot = await mkdtemp(
      path.join(os.tmpdir(), "rhub-epic6-integration-history-"),
    );
    const runToken = `${Date.now()}`;
    const relativePath = `Boletos/nota-${runToken}.txt`;
    const sourceContent = `Valor total: R$ 1.234,56 em 07/08/2026. Referencia ${runToken}.`;
    await mkdir(path.join(root, "Boletos"), { recursive: true });
    await mkdir(path.join(historicalRoot, "Boletos"), { recursive: true });
    await writeFile(path.join(root, relativePath), sourceContent);
    const historicalPath = path.join(historicalRoot, relativePath);
    await writeFile(historicalPath, sourceContent);
    await utimes(
      historicalPath,
      new Date("2020-01-01"),
      new Date("2020-01-01"),
    );
    const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:55321";
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) {
      throw new Error("EPIC6_INTEGRATION_REQUIRES_SERVICE_ROLE_KEY");
    }
    const client = createClient(url, key);
    const quota = {
      dbBytesUsed: 0,
      storageBytesUsed: 0,
      dbLimitBytes: 10_000_000,
      storageLimitBytes: 10_000_000,
      guardRatio: 0.8,
    };
    const paused = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      quota: { ...quota, dbBytesUsed: 8_000_000, estimatedDbDelta: 1 },
    });
    expect(paused.status).toBe("paused");
    const { data: pausedRun } = await client
      .schema("private_ingestion")
      .from("ingestion_run")
      .select("status")
      .eq("id", paused.runId)
      .single();
    expect(pausedRun.status).toBe("paused");
    const { data: pausedSnapshot } = await client
      .schema("private_ingestion")
      .from("quota_snapshot")
      .select("decision")
      .eq("run_id", paused.runId)
      .single();
    expect(pausedSnapshot.decision).toBe("pause");
    const first = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      quota,
    });
    expect(first.status).toBe("completed");
    expect(first.chunksPublished).toBeGreaterThan(0);
    expect(first.factsPublished).toBeGreaterThan(0);
    const { data: sourceFile } = await client
      .schema("private_ingestion")
      .from("source_file")
      .select("id")
      .eq("root_key", "01_RH-CURSOS_ATUAL")
      .eq("relative_path", relativePath)
      .single();
    const { data: document } = await client
      .schema("knowledge")
      .from("knowledge_document")
      .select("id")
      .eq("source_file_id", sourceFile.id)
      .single();
    const { data: initialVersion } = await client
      .schema("knowledge")
      .from("knowledge_document_version")
      .select("id")
      .eq("document_id", document.id)
      .eq("is_current", true)
      .single();
    const { count: documents } = await client
      .schema("knowledge")
      .from("knowledge_document")
      .select("*", { count: "exact", head: true })
      .eq("id", document.id);
    const { count: chunks } = await client
      .schema("knowledge")
      .from("knowledge_chunk")
      .select("*", { count: "exact", head: true })
      .eq("document_version_id", initialVersion.id);
    expect(documents).toBe(1);
    expect(chunks).toBeGreaterThan(0);
    const { data: model } = await client
      .schema("knowledge")
      .from("embedding_model")
      .select("id")
      .eq("model_name", "intfloat/multilingual-e5-small")
      .eq("model_revision", "pilot-384")
      .single();
    const { data: firstChunk } = await client
      .schema("knowledge")
      .from("knowledge_chunk")
      .select("id")
      .eq("document_version_id", initialVersion.id)
      .limit(1)
      .single();
    const semanticVector = [1, ...Array(383).fill(0)];
    await client
      .schema("knowledge")
      .from("chunk_embedding")
      .insert({
        chunk_id: firstChunk.id,
        model_id: model.id,
        embedding: `[${semanticVector.join(",")}]`,
        vector_digest: "0".repeat(64),
      });
    const second = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      parentRunId: first.runId ?? undefined,
      quota,
    });
    expect(second.status).toBe("completed");
    expect(second.replayed).toBeGreaterThan(0);
    const { data: replayRun } = await client
      .schema("private_ingestion")
      .from("ingestion_run")
      .select("parent_run_id")
      .eq("id", second.runId)
      .single();
    expect(replayRun.parent_run_id).toBe(first.runId);
    const semanticProvider = {
      modelName: "intfloat/multilingual-e5-small",
      modelRevision: "pilot-v2",
      dimension: 384,
      embed: async (texts: string[]) => texts.map(() => semanticVector),
    };
    const third = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      parentRunId: second.runId ?? undefined,
      embeddingProvider: semanticProvider,
      quota,
    });
    expect(third.replayed).toBeGreaterThan(0);
    const { count: activeModels } = await client
      .schema("knowledge")
      .from("embedding_model")
      .select("*", { count: "exact", head: true })
      .eq("active", true)
      .eq("model_name", "intfloat/multilingual-e5-small");
    expect(activeModels).toBe(1);
    const { data: generatedEmbedding } = await client
      .schema("knowledge")
      .from("chunk_embedding")
      .select("vector_digest,embedding_model!inner(model_revision)")
      .eq("chunk_id", firstChunk.id)
      .eq("embedding_model.model_revision", "pilot-v2")
      .limit(1)
      .single();
    const expectedDigest = createHash("sha256")
      .update(Buffer.from(new Float32Array(semanticVector).buffer))
      .digest("hex");
    expect(generatedEmbedding.vector_digest).toBe(expectedDigest);
    const pilotReport = await buildPilotReport(client, first.runId!, [
      "valor total por boleto",
      "empenhos por período",
    ]);
    expect(pilotReport.runId).toBe(first.runId);
    expect(pilotReport.extraction.succeeded).toBeGreaterThan(0);
    expect(pilotReport.coverage.boletos.eligible).toBe(2);
    expect(pilotReport.verificationQuestions).toHaveLength(2);
    expect(pilotReport.artifacts.documents).toBe(1);
    expect(pilotReport.artifacts.chunks).toBe(chunks);
    expect(pilotReport.artifacts.embeddings).toBeGreaterThan(0);
    expect(JSON.stringify(pilotReport)).not.toContain(root);
    const { count: documentsAfterReplay } = await client
      .schema("knowledge")
      .from("knowledge_document")
      .select("*", { count: "exact", head: true })
      .eq("id", document.id);
    const { count: chunksAfterReplay } = await client
      .schema("knowledge")
      .from("knowledge_chunk")
      .select("*", { count: "exact", head: true })
      .eq("document_version_id", initialVersion.id);
    const { count: factsAfterReplay } = await client
      .schema("warehouse")
      .from("fact_record")
      .select("*", { count: "exact", head: true })
      .eq("document_version_id", initialVersion.id);
    expect(documentsAfterReplay).toBe(documents);
    expect(chunksAfterReplay).toBe(chunks);
    expect(factsAfterReplay).toBe(first.factsPublished);

    // A new digest on the same logical path must stage and promote exactly one
    // current version, then become a replay on the next run.
    await writeFile(
      path.join(root, relativePath),
      `Valor total: R$ 2.000,00 em 08/08/2026. Referencia ${runToken}.`,
    );
    const rotated = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      quota,
    });
    expect(rotated.status).toBe("completed");
    const rotatedReplay = await runIngestion(client, {
      mode: "publish",
      roots: {
        "01_RH-CURSOS_ATUAL": root,
        "02_RH-CURSOS_HISTORICO": historicalRoot,
      },
      parentRunId: rotated.runId ?? undefined,
      quota,
    });
    expect(rotatedReplay.replayed).toBeGreaterThan(0);
    const { data: currentVersions } = await client
      .schema("knowledge")
      .from("knowledge_document_version")
      .select("id,is_current,publication_status")
      .eq("document_id", document.id)
      .eq("is_current", true);
    expect(currentVersions).toHaveLength(1);
    expect(currentVersions[0].publication_status).toBe("published");

    const admin = client;
    const email = `epic6-${Date.now()}@example.test`;
    const { data: createdUser, error: createUserError } =
      await admin.auth.admin.createUser({
        email,
        password: "Epic6-local-password-123!",
        email_confirm: true,
      });
    expect(createUserError).toBeNull();
    expect(createdUser.user).toBeTruthy();
    const anonKey = process.env.SUPABASE_ANON_KEY;
    if (!anonKey) {
      throw new Error("EPIC6_INTEGRATION_REQUIRES_ANON_KEY");
    }
    const authenticated = createClient(url, anonKey);
    const { error: signInError } = await authenticated.auth.signInWithPassword({
      email,
      password: "Epic6-local-password-123!",
    });
    expect(signInError).toBeNull();
    const { data: unprivilegedUser } = await admin.auth.admin.createUser({
      email: `epic6-unprivileged-${Date.now()}@example.test`,
      password: "Epic6-local-password-123!",
      email_confirm: true,
    });
    const unprivileged = createClient(url, anonKey);
    expect(
      (
        await unprivileged.auth.signInWithPassword({
          email: unprivilegedUser.user!.email!,
          password: "Epic6-local-password-123!",
        })
      ).error,
    ).toBeNull();
    // Keep the already-issued JWT but remove its profile/user through Auth
    // Admin. The RLS helper must then deny the session as non-gestor.
    await admin.auth.admin.deleteUser(unprivilegedUser.user!.id);
    expect(
      await searchKnowledge(unprivileged, { query: "Valor", mode: "text" }),
    ).toEqual([]);
    const searchResults = await searchKnowledge(authenticated, {
      query: "Valor",
      mode: "text",
    });
    expect(searchResults.length).toBeGreaterThan(0);
    const semanticResults = await searchKnowledge(authenticated, {
      query: "termo ausente",
      mode: "semantic",
      embedding: semanticVector,
    });
    expect(semanticResults.length).toBeGreaterThan(0);
    const factResults = await searchFacts(authenticated, {
      validation_status: "pending",
    });
    expect(factResults.length).toBeGreaterThan(0);
    expect(
      (await searchFacts(authenticated, { category_code: "boletos" })).every(
        (fact: { category_code: string }) => fact.category_code === "boletos",
      ),
    ).toBe(true);
    const { error: storageUploadError } = await authenticated.storage
      .from("knowledge-originals-private")
      .upload("unauthorized/test.txt", new Blob(["blocked"]));
    expect(storageUploadError).toBeTruthy();
    const { data: anonymousRows, error: anonymousError } = await createClient(
      url,
      anonKey,
    )
      .schema("knowledge")
      .from("knowledge_document")
      .select("id");
    expect(anonymousError?.code).toBe("42501");
    expect(anonymousRows).toBeNull();
    const { data: rotatedCurrentVersion } = await admin
      .schema("knowledge")
      .from("knowledge_document_version")
      .select("id")
      .eq("document_id", document.id)
      .eq("is_current", true)
      .single();
    const { data: fact } = await admin
      .schema("warehouse")
      .from("fact_record")
      .select("id")
      .eq("document_version_id", rotatedCurrentVersion.id)
      .limit(1)
      .single();
    expect(fact).toBeTruthy();
    const validated = await validateWarehouseFact(
      authenticated,
      fact.id,
      "validated",
      "revisado no piloto",
    );
    expect(validated.validation_status).toBe("validated");
    await expect(
      validateWarehouseFact(
        authenticated,
        fact.id,
        "rejected",
        "segunda revisão inválida",
      ),
    ).rejects.toBeTruthy();
    const { data: factEvent } = await admin
      .schema("warehouse")
      .from("fact_validation_event")
      .select("id")
      .eq("fact_id", fact.id)
      .limit(1)
      .single();
    expect(
      (
        await admin
          .schema("warehouse")
          .from("fact_validation_event")
          .update({ note: "tamper" })
          .eq("id", factEvent.id)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await admin
          .schema("warehouse")
          .from("fact_validation_event")
          .delete()
          .eq("id", factEvent.id)
      ).error,
    ).toBeTruthy();
    const { data: quotaSnapshot } = await admin
      .schema("private_ingestion")
      .from("quota_snapshot")
      .select("id")
      .eq("run_id", first.runId)
      .limit(1)
      .single();
    expect(
      (
        await admin
          .schema("private_ingestion")
          .from("quota_snapshot")
          .update({ provider_payload: { tamper: true } })
          .eq("id", quotaSnapshot.id)
      ).error,
    ).toBeTruthy();
    const { data: documentPayload } = await authenticated.rpc(
      "get_knowledge_document",
      { p_document_id: document.id, p_version_id: null },
    );
    expect(documentPayload.source.path).toBe(relativePath);
    const { data: sourceVersionsBeforePurge } = await admin
      .schema("knowledge")
      .from("knowledge_document_version")
      .select("source_version_id")
      .eq("document_id", document.id);
    expect(sourceVersionsBeforePurge.length).toBeGreaterThan(0);
    const approverEmail = `epic6-approver-${Date.now()}@example.test`;
    const { data: approver, error: approverError } =
      await admin.auth.admin.createUser({
        email: approverEmail,
        password: "Epic6-local-password-123!",
        email_confirm: true,
      });
    expect(approverError).toBeNull();
    const factPurgeRequest = await requestPurge(admin, {
      targetType: "fact",
      targetId: fact.id,
      reasonCode: "fact_target_test",
      requestedBy: createdUser.user!.id,
    });
    expect(
      (await approvePurge(admin, factPurgeRequest.id, approver.user!.id))
        .status,
    ).toBe("approved");
    expect(
      (await executePurge(admin, factPurgeRequest.id)).request.status,
    ).toBe("completed");
    const chunkPurgeRequest = await requestPurge(admin, {
      targetType: "chunk",
      targetId: firstChunk.id,
      reasonCode: "chunk_target_test",
      requestedBy: createdUser.user!.id,
    });
    expect(
      (await approvePurge(admin, chunkPurgeRequest.id, approver.user!.id))
        .status,
    ).toBe("approved");
    expect(
      (await executePurge(admin, chunkPurgeRequest.id)).request.status,
    ).toBe("completed");
    const selfApprovalRequest = await requestPurge(admin, {
      targetType: "document",
      targetId: document.id,
      reasonCode: "self_approval_test",
      requestedBy: createdUser.user!.id,
    });
    await expect(
      approvePurge(admin, selfApprovalRequest.id, createdUser.user!.id),
    ).rejects.toThrow("purge_self_approval_forbidden");
    const purgeRequest = await requestPurge(admin, {
      targetType: "document",
      targetId: document.id,
      reasonCode: "integration_test",
      requestedBy: createdUser.user!.id,
    });
    await expect(
      executeDocumentPurge(admin, purgeRequest.id, document.id),
    ).rejects.toThrow("purge_request_not_approved_for_document");
    expect(
      (await approvePurge(admin, purgeRequest.id, approver.user!.id)).status,
    ).toBe("approved");
    const purgeResult = await executeDocumentPurge(
      admin,
      purgeRequest.id,
      document.id,
    );
    expect(purgeResult.request.status).toBe("completed");
    const sourceVersionIds = sourceVersionsBeforePurge.map(
      (version) => version.source_version_id,
    );
    const { data: purgedSourceVersions } = await admin
      .schema("private_ingestion")
      .from("source_file_version")
      .select("id,storage_state")
      .in("id", sourceVersionIds);
    expect(purgedSourceVersions).toHaveLength(sourceVersionIds.length);
    expect(
      purgedSourceVersions.every(
        (version) => version.storage_state === "purged",
      ),
    ).toBe(true);
    const { data: purgeEvent } = await admin
      .schema("private_ingestion")
      .from("purge_event")
      .select("id")
      .eq("request_id", purgeRequest.id)
      .limit(1)
      .single();
    expect(
      (
        await admin
          .schema("private_ingestion")
          .from("purge_event")
          .update({ affected_counts: { tamper: 1 } })
          .eq("id", purgeEvent.id)
      ).error,
    ).toBeTruthy();
    expect(
      (
        await admin
          .schema("private_ingestion")
          .from("purge_event")
          .delete()
          .eq("id", purgeEvent.id)
      ).error,
    ).toBeTruthy();
    expect(
      await searchKnowledge(authenticated, { query: runToken, mode: "text" }),
    ).toEqual([]);
    await admin.auth.admin.deleteUser(createdUser.user!.id);
    await admin.auth.admin.deleteUser(approver.user!.id);
  }, 30_000);
});
