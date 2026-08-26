import { randomUUID } from "node:crypto";
import { z } from "zod";
import { submitTransactionalEmail } from "./transactional.ts";
import {
  canSendWithinFrequencyCap,
  listEmailContacts,
  matchesDynamicSegment,
} from "./contacts.ts";
import type { EmailTransportAdapter } from "./transport.ts";
import {
  DynamicSegmentDefinitionSchema,
  EmailContactSchema,
  type EmailServiceOptions,
} from "./types.ts";

export const AutomationTriggerSchema = z.enum([
  "new_contact",
  "tag_added",
  "scheduled_date",
]);
export const AutomationActionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("send_email"),
    template_id: z.string().uuid(),
    template_version_id: z.string().uuid(),
  }),
  z.object({
    type: z.literal("wait"),
    minutes: z.number().int().positive().max(525600),
  }),
  z.object({ type: z.literal("end") }),
]);
export const AutomationLifecycleSchema = z.enum([
  "draft",
  "active",
  "paused",
  "ended",
]);
export const AutomationSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().min(1),
  trigger: AutomationTriggerSchema,
  trigger_config: z.record(z.string(), z.unknown()).default({}),
  steps: z.array(AutomationActionSchema).min(1).max(20),
  lifecycle: AutomationLifecycleSchema,
  goal: z.string().max(500).nullable(),
  exit_condition: DynamicSegmentDefinitionSchema,
  reentry_policy: z.enum(["allow", "deny"]).default("deny"),
  created_at: z.string(),
  updated_at: z.string(),
});
export const AutomationRunSchema = z.object({
  id: z.string().uuid(),
  automation_id: z.string().uuid(),
  contact_id: z.string().uuid(),
  trigger_key: z.string(),
  status: z.enum([
    "running",
    "waiting",
    "processing",
    "completed",
    "exited",
    "failed",
  ]),
  current_step: z.number().int().nonnegative(),
  next_run_at: z.string().nullable(),
  timeline: z.array(z.record(z.string(), z.unknown())),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Automation = z.infer<typeof AutomationSchema>;
export type AutomationRun = z.infer<typeof AutomationRunSchema>;

export function evaluateAutomationContactEligibility(input: {
  consentGranted: boolean;
  marketingOptIn: boolean | undefined;
  frequencyCap: number | null;
  recentEligibleSends: number;
}) {
  if (!input.consentGranted)
    return { allowed: false, reason: "consent_not_granted" } as const;
  if (input.marketingOptIn === false)
    return {
      allowed: false,
      reason: "category_preference_disabled:marketing",
    } as const;
  const frequency = canSendWithinFrequencyCap(
    input.frequencyCap,
    input.recentEligibleSends,
  );
  return frequency.allowed
    ? ({ allowed: true, reason: null } as const)
    : ({
        allowed: false,
        reason: frequency.reason ?? "frequency_cap_exceeded",
      } as const);
}

function monthStart(date: Date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1),
  ).toISOString();
}

const ScheduledTriggerConfigSchema = z.object({
  scheduled_at: z.string().datetime(),
  segment_id: z.string().uuid().optional(),
  processed_at: z.string().datetime().optional(),
});

const TRANSITIONS: Record<
  z.infer<typeof AutomationLifecycleSchema>,
  z.infer<typeof AutomationLifecycleSchema>[]
> = {
  draft: ["active"],
  active: ["paused", "ended"],
  paused: ["active", "ended"],
  ended: [],
};
export function canTransitionAutomation(
  from: Automation["lifecycle"],
  to: Automation["lifecycle"],
) {
  return TRANSITIONS[from].includes(to);
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function createEmailAutomation(
  input: {
    name: string;
    trigger: z.input<typeof AutomationTriggerSchema>;
    trigger_config?: Record<string, unknown>;
    steps: z.input<typeof AutomationActionSchema>[];
    goal?: string;
    exit_condition?: Record<string, unknown>;
    reentry_policy?: "allow" | "deny";
  },
  { client, ownerId }: EmailServiceOptions,
) {
  const trigger = AutomationTriggerSchema.parse(input.trigger);
  const steps = z.array(AutomationActionSchema).parse(input.steps);
  const { data, error } = await client
    .from("email_automation")
    .insert([
      {
        ...(ownerId ? { owner_id: ownerId } : {}),
        name: input.name.trim(),
        trigger,
        trigger_config: input.trigger_config ?? {},
        steps,
        lifecycle: "draft",
        goal: input.goal?.trim() ?? null,
        exit_condition: input.exit_condition ?? { all: [] },
        reentry_policy: input.reentry_policy ?? "deny",
      },
    ])
    .select("*")
    .single();
  throwOnError(error);
  return AutomationSchema.parse(data);
}

export async function listEmailAutomations({
  client,
  ownerId,
}: EmailServiceOptions): Promise<Automation[]> {
  let query = client.from("email_automation").select("*").order("created_at");
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query;
  throwOnError(error);
  return z.array(AutomationSchema).parse(data ?? []);
}

export async function transitionEmailAutomation(
  id: string,
  lifecycle: Automation["lifecycle"],
  { client, ownerId }: EmailServiceOptions,
) {
  let read = client.from("email_automation").select("*").eq("id", id).limit(1);
  if (ownerId) read = read.eq("owner_id", ownerId);
  const { data, error } = await read.single();
  throwOnError(error);
  const current = AutomationSchema.parse(data);
  if (!canTransitionAutomation(current.lifecycle, lifecycle))
    throw new Error(
      `automation_transition_invalid:${current.lifecycle}->${lifecycle}`,
    );
  let update = client
    .from("email_automation")
    .update({ lifecycle })
    .eq("id", id);
  if (ownerId) update = update.eq("owner_id", ownerId);
  const { data: updated, error: updateError } = await update
    .select("*")
    .single();
  throwOnError(updateError);
  return AutomationSchema.parse(updated);
}

export async function triggerEmailAutomation(
  input: { automation_id: string; contact_id: string; trigger_key?: string },
  { client, ownerId }: EmailServiceOptions,
) {
  const triggerKey = input.trigger_key ?? randomUUID();
  let automationQuery = client
    .from("email_automation")
    .select("*")
    .eq("id", input.automation_id)
    .limit(1);
  if (ownerId) automationQuery = automationQuery.eq("owner_id", ownerId);
  const { data: automationRow, error: automationError } =
    await automationQuery.single();
  throwOnError(automationError);
  const automation = AutomationSchema.parse(automationRow);
  if (automation.lifecycle !== "active") {
    throw new Error(`automation_not_active:${automation.lifecycle}`);
  }
  if (automation.reentry_policy === "deny") {
    let previousQuery = client
      .from("email_automation_run")
      .select("id")
      .eq("automation_id", automation.id)
      .eq("contact_id", input.contact_id)
      .limit(1);
    if (ownerId) previousQuery = previousQuery.eq("owner_id", ownerId);
    const { data: previous, error: previousError } =
      await previousQuery.maybeSingle();
    throwOnError(previousError);
    if (previous?.id) return { duplicate: true, trigger_key: triggerKey };
  }
  const { data, error } = await client
    .from("email_automation_run")
    .insert([
      {
        ...(ownerId ? { owner_id: ownerId } : {}),
        automation_id: input.automation_id,
        contact_id: input.contact_id,
        trigger_key: triggerKey,
        status: "running",
        current_step: 0,
        next_run_at: null,
        timeline: [
          {
            event: "triggered",
            trigger_key: triggerKey,
            goal: automation.goal,
            reentry_policy: automation.reentry_policy,
          },
        ],
      },
    ])
    .select("*")
    .single();
  if (error?.code === "23505")
    return { duplicate: true, trigger_key: triggerKey };
  throwOnError(error);
  return { duplicate: false, run: AutomationRunSchema.parse(data) };
}

export async function processDueAutomationRuns(
  options: EmailServiceOptions & {
    from?: string;
    transport?: EmailTransportAdapter;
    now?: Date;
    limit?: number;
  },
) {
  if (!options.ownerId) throw new Error("owner_id_required");
  const now = options.now ?? new Date();
  const scheduled = await triggerDueScheduledAutomations({ ...options, now });
  const limit = z
    .number()
    .int()
    .positive()
    .max(100)
    .parse(options.limit ?? 25);
  const { data, error } = await options.client
    .from("email_automation_run")
    .select("id")
    .eq("owner_id", options.ownerId)
    .in("status", ["running", "waiting", "processing"])
    .or(`next_run_at.is.null,next_run_at.lte.${now.toISOString()}`)
    .order("created_at")
    .limit(limit);
  throwOnError(error);
  const results: AutomationRun[] = [];
  for (const row of data ?? []) {
    const { data: claimed, error: claimError } = await options.client.rpc(
      "claim_email_automation_run",
      {
        p_owner_id: options.ownerId,
        p_run_id: row.id,
        p_now: now.toISOString(),
      },
    );
    throwOnError(claimError);
    if (claimed)
      results.push(
        await advanceEmailAutomationRun(row.id as string, { ...options, now }),
      );
  }
  return { processed: results.length, scheduled, runs: results };
}

export async function triggerDueScheduledAutomations(
  options: EmailServiceOptions & { now?: Date },
) {
  if (!options.ownerId) throw new Error("owner_id_required");
  const now = options.now ?? new Date();
  const { data, error } = await options.client
    .from("email_automation")
    .select("*")
    .eq("owner_id", options.ownerId)
    .eq("lifecycle", "active")
    .eq("trigger", "scheduled_date");
  throwOnError(error);
  const results: Array<{
    automation_id: string;
    contacts: number;
    status: "triggered" | "pending" | "invalid" | "processed";
  }> = [];
  for (const row of data ?? []) {
    const automation = AutomationSchema.parse(row);
    const config = ScheduledTriggerConfigSchema.safeParse(
      automation.trigger_config,
    );
    if (!config.success) {
      results.push({
        automation_id: automation.id,
        contacts: 0,
        status: "invalid",
      });
      continue;
    }
    if (config.data.processed_at) {
      results.push({
        automation_id: automation.id,
        contacts: 0,
        status: "processed",
      });
      continue;
    }
    if (new Date(config.data.scheduled_at) > now) {
      results.push({
        automation_id: automation.id,
        contacts: 0,
        status: "pending",
      });
      continue;
    }
    const contacts = await listEmailContacts(
      {
        status: "active",
        dynamic_segment_id: config.data.segment_id,
      },
      options,
    );
    for (const contact of contacts) {
      await triggerEmailAutomation(
        {
          automation_id: automation.id,
          contact_id: contact.id,
          trigger_key: `scheduled_date:${automation.id}:${config.data.scheduled_at}`,
        },
        options,
      );
    }
    const { error: updateError } = await options.client
      .from("email_automation")
      .update({
        trigger_config: {
          ...automation.trigger_config,
          processed_at: now.toISOString(),
        },
      })
      .eq("id", automation.id)
      .eq("owner_id", options.ownerId);
    throwOnError(updateError);
    results.push({
      automation_id: automation.id,
      contacts: contacts.length,
      status: "triggered",
    });
  }
  return results;
}

export async function listAutomationRuns(
  automationId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_automation_run")
    .select("*")
    .eq("automation_id", automationId)
    .order("created_at", { ascending: false });
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query;
  throwOnError(error);
  return z.array(AutomationRunSchema).parse(data ?? []);
}

/** Return every automation run for one contact, preserving each run's
 * append-only timeline and applying the owner scope before rows are exposed. */
export async function listAutomationRunsByContact(
  contactId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  const parsedContactId = z.string().uuid().parse(contactId);
  let query = client
    .from("email_automation_run")
    .select("*")
    .eq("contact_id", parsedContactId)
    .order("created_at", { ascending: false });
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query;
  throwOnError(error);
  return z.array(AutomationRunSchema).parse(data ?? []);
}

/** Advance one due automation action. The function is intentionally one-step
 * per invocation so a scheduler can retry safely and observe each transition.
 * A send action requires configured transport so eligibility, quota and
 * delivery state are enforced before the run advances.
 */
export async function advanceEmailAutomationRun(
  runId: string,
  options: EmailServiceOptions & {
    from?: string;
    transport?: EmailTransportAdapter;
    now?: Date;
  },
) {
  if (!options.ownerId) throw new Error("owner_id_required");
  const now = options.now ?? new Date();
  const { data: runRow, error: runError } = await options.client
    .from("email_automation_run")
    .select("*")
    .eq("id", runId)
    .eq("owner_id", options.ownerId)
    .single();
  throwOnError(runError);
  const run = AutomationRunSchema.parse(runRow);
  if (
    run.status !== "running" &&
    run.status !== "processing" &&
    !(
      run.status === "waiting" &&
      run.next_run_at &&
      new Date(run.next_run_at) <= now
    )
  )
    return run;
  const { data: automationRow, error: automationError } = await options.client
    .from("email_automation")
    .select("*")
    .eq("id", run.automation_id)
    .eq("owner_id", options.ownerId)
    .single();
  throwOnError(automationError);
  const automation = AutomationSchema.parse(automationRow);
  if (automation.lifecycle === "ended") {
    const { data: exited, error: exitError } = await options.client
      .from("email_automation_run")
      .update({
        status: "exited",
        next_run_at: null,
        timeline: [
          ...run.timeline,
          { event: "automation_ended", at: now.toISOString() },
        ],
      })
      .eq("id", run.id)
      .eq("owner_id", options.ownerId)
      .select("*")
      .single();
    throwOnError(exitError);
    return AutomationRunSchema.parse(exited);
  }
  if (automation.lifecycle !== "active") return run;

  const { data: contactRow, error: contactError } = await options.client
    .from("email_contact")
    .select("*")
    .eq("id", run.contact_id)
    .eq("owner_id", options.ownerId)
    .single();
  throwOnError(contactError);
  const contact = EmailContactSchema.parse(contactRow);
  if (
    automation.exit_condition.all.length > 0 &&
    matchesDynamicSegment(contact, automation.exit_condition)
  ) {
    const { data: exited, error: exitError } = await options.client
      .from("email_automation_run")
      .update({
        status: "exited",
        next_run_at: null,
        timeline: [
          ...run.timeline,
          {
            event: "exit_condition_met",
            goal: automation.goal,
            at: now.toISOString(),
          },
        ],
      })
      .eq("id", run.id)
      .eq("owner_id", options.ownerId)
      .select("*")
      .single();
    throwOnError(exitError);
    return AutomationRunSchema.parse(exited);
  }
  const action = automation.steps[run.current_step];
  const timeline = [
    ...run.timeline,
    { event: "step_started", step: run.current_step, at: now.toISOString() },
  ];
  let patch: Record<string, unknown>;
  if (!action || action.type === "end") {
    patch = {
      status: "completed",
      current_step: automation.steps.length,
      next_run_at: null,
      timeline: [...timeline, { event: "completed", at: now.toISOString() }],
    };
  } else if (action.type === "wait") {
    const nextRunAt = new Date(now.getTime() + action.minutes * 60_000);
    patch = {
      status: "waiting",
      current_step: run.current_step + 1,
      next_run_at: nextRunAt.toISOString(),
      timeline: [
        ...timeline,
        { event: "waiting", minutes: action.minutes, at: now.toISOString() },
      ],
    };
  } else {
    const { count, error: countError } = await options.client
      .from("email_delivery")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", options.ownerId)
      .eq("contact_id", contact.id)
      .in("status", ["sent", "delivered"])
      .gte("created_at", monthStart(now));
    throwOnError(countError);
    const eligibility = evaluateAutomationContactEligibility({
      consentGranted: contact.consent.granted,
      marketingOptIn: contact.preferences.marketing,
      frequencyCap: contact.frequency_cap,
      recentEligibleSends: count ?? 0,
    });
    if (!eligibility.allowed) {
      patch = {
        status: "failed",
        next_run_at: null,
        timeline: [
          ...timeline,
          {
            event: "failed",
            step: run.current_step,
            reason: eligibility.reason,
            at: now.toISOString(),
          },
        ],
      };
    } else if (!options.transport || !options.from) {
      patch = {
        status: "failed",
        next_run_at: null,
        timeline: [
          ...timeline,
          {
            event: "failed",
            step: run.current_step,
            reason: "automation_transport_not_configured",
            at: now.toISOString(),
          },
        ],
      };
    } else {
      try {
        const delivery = await submitTransactionalEmail(
          {
            event_type: `automation:${automation.id}`,
            recipient: contact.email,
            template: action.template_version_id,
            variables: {
              email: contact.email,
              full_name: contact.full_name ?? "",
              custom_fields: contact.custom_fields,
            },
            idempotency_key: `automation:${run.id}:step:${run.current_step}`,
          },
          options,
        );
        if (delivery.result.status === "failed")
          throw new Error("transactional_send_failed");
        patch = {
          status: "running",
          current_step: run.current_step + 1,
          next_run_at: null,
          timeline: [
            ...timeline,
            {
              event: "send_queued",
              step: run.current_step,
              transactional_id: delivery.result.id,
              at: now.toISOString(),
            },
          ],
        };
      } catch (error) {
        patch = {
          status: "failed",
          next_run_at: null,
          timeline: [
            ...timeline,
            {
              event: "failed",
              step: run.current_step,
              reason: error instanceof Error ? error.message : "send_failed",
              at: now.toISOString(),
            },
          ],
        };
      }
    }
  }
  const { data: updated, error: updateError } = await options.client
    .from("email_automation_run")
    .update(patch)
    .eq("id", run.id)
    .eq("owner_id", options.ownerId)
    .select("*")
    .single();
  throwOnError(updateError);
  return AutomationRunSchema.parse(updated);
}
