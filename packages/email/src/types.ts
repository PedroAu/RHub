import { z } from "zod";

export const EmailContactStatusSchema = z.enum([
  "active",
  "unsubscribed",
  "bounced",
  "complained",
  "suppressed",
  "archived",
]);

export const EmailConsentSchema = z.object({
  granted: z.boolean(),
  source: z.string().trim().min(1).max(160),
  method: z.string().trim().min(1).max(80),
  captured_at: z.string().datetime().optional(),
});
export const EmailPreferencesSchema = z.record(z.string(), z.boolean());
export const EmailCustomFieldsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);

export const EmailContactSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  email: z.string().email(),
  email_normalized: z.string().email(),
  full_name: z.string().nullable(),
  status: EmailContactStatusSchema,
  origin: z.string().min(1),
  consent: EmailConsentSchema,
  custom_fields: EmailCustomFieldsSchema,
  preferences: EmailPreferencesSchema,
  frequency_cap: z.number().int().positive().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
});

export const CreateEmailContactSchema = z.object({
  email: z.string().trim().min(3).max(320).email(),
  full_name: z.string().trim().max(200).optional(),
  status: EmailContactStatusSchema.optional(),
  origin: z.string().trim().min(1).max(100),
  consent: EmailConsentSchema,
  custom_fields: EmailCustomFieldsSchema.optional(),
  preferences: EmailPreferencesSchema.optional(),
  frequency_cap: z.number().int().positive().nullable().optional(),
  lists: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
});

export const UpdateEmailContactSchema =
  CreateEmailContactSchema.partial().extend({
    id: z.string().uuid(),
  });

export const EmailContactFilterSchema = z.object({
  status: EmailContactStatusSchema.optional(),
  origin: z.string().trim().min(1).optional(),
  list: z.string().trim().min(1).optional(),
  tags: z.array(z.string().trim().min(1)).max(100).optional(),
  dynamic_segment_id: z.string().uuid().optional(),
  limit: z.number().int().positive().max(15_000).optional(),
});

export const DynamicSegmentDefinitionSchema = z.object({
  all: z
    .array(
      z.object({
        field: z.string().trim().min(1),
        operator: z.enum(["eq", "neq", "contains", "exists"]),
        value: z.unknown().optional(),
      }),
    )
    .max(50)
    .default([]),
});

export const DynamicSegmentSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().min(1),
  definition: DynamicSegmentDefinitionSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const EmailNamedAudienceSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  created_at: z.string(),
  updated_at: z.string(),
});

export const CreateEmailNamedAudienceSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export type EmailContactStatus = z.infer<typeof EmailContactStatusSchema>;
export type EmailContact = z.infer<typeof EmailContactSchema>;
export type CreateEmailContactInput = z.infer<typeof CreateEmailContactSchema>;
export type UpdateEmailContactInput = z.infer<typeof UpdateEmailContactSchema>;
export type EmailContactFilter = z.infer<typeof EmailContactFilterSchema>;
export type DynamicSegmentDefinition = z.infer<
  typeof DynamicSegmentDefinitionSchema
>;
export type DynamicSegment = z.infer<typeof DynamicSegmentSchema>;
export type EmailNamedAudience = z.infer<typeof EmailNamedAudienceSchema>;
export type CreateEmailNamedAudienceInput = z.infer<
  typeof CreateEmailNamedAudienceSchema
>;

export type EmailServiceOptions = {
  client: import("@supabase/supabase-js").SupabaseClient;
  ownerId?: string;
};

export type CsvRejectedRow = {
  row: number;
  email?: string;
  reason: string;
};

export type CsvImportReport = {
  imported: number;
  rejected: number;
  duplicates: number;
  updated: number;
  rejected_rows: CsvRejectedRow[];
};
