import {
  SendEmailCommand,
  SESv2Client,
  type SESv2ClientConfig,
} from "@aws-sdk/client-sesv2";
import { z } from "zod";

export const EmailTransportMessageSchema = z.object({
  internal_delivery_id: z.string().uuid(),
  recipient: z.string().email(),
  from: z.string().email(),
  subject: z.string().trim().min(1).max(998),
  html: z.string().min(1),
  text: z.string().optional(),
  configuration_set: z.string().trim().min(1).optional(),
});

export type EmailTransportMessage = z.infer<typeof EmailTransportMessageSchema>;
export type EmailTransportResult = { provider_message_id: string };

export interface EmailTransportAdapter {
  send(message: EmailTransportMessage): Promise<EmailTransportResult>;
}

export type SesConfiguration = {
  region: string;
  from: string;
  configuration_set?: string;
  environment: "sandbox" | "production";
  identity_verified: boolean;
  production_approved: boolean;
};

export function readSesConfiguration(
  env: NodeJS.ProcessEnv = process.env,
): SesConfiguration {
  const environment =
    env.SES_ENVIRONMENT === "production" ? "production" : "sandbox";
  return {
    region: env.AWS_REGION?.trim() ?? "",
    from: env.EMAIL_FROM_ADDRESS?.trim() ?? "",
    configuration_set: env.SES_CONFIGURATION_SET?.trim() || undefined,
    environment,
    identity_verified: env.SES_IDENTITY_VERIFIED === "true",
    production_approved: env.SES_PRODUCTION_APPROVED === "true",
  };
}

export function assertSesReady(configuration: SesConfiguration): void {
  const pending: string[] = [];
  if (!configuration.region) pending.push("AWS_REGION");
  if (!configuration.from) pending.push("EMAIL_FROM_ADDRESS");
  if (!configuration.identity_verified) pending.push("SES_IDENTITY_VERIFIED");
  if (
    configuration.environment === "production" &&
    !configuration.production_approved
  ) {
    pending.push("SES_PRODUCTION_APPROVED");
  }
  if (pending.length) throw new Error(`ses_not_ready:${pending.join(",")}`);
}

export class SesTransportAdapter implements EmailTransportAdapter {
  private readonly client: SESv2Client;
  private readonly configuration: SesConfiguration;

  constructor(
    options: {
      configuration?: SesConfiguration;
      client?: SESv2Client;
      clientConfig?: SESv2ClientConfig;
    } = {},
  ) {
    this.configuration = options.configuration ?? readSesConfiguration();
    assertSesReady(this.configuration);
    this.client =
      options.client ??
      new SESv2Client(
        options.clientConfig ?? {
          region: this.configuration.region,
        },
      );
  }

  async send(message: EmailTransportMessage): Promise<EmailTransportResult> {
    const payload = EmailTransportMessageSchema.parse(message);
    if (payload.from.toLowerCase() !== this.configuration.from.toLowerCase())
      throw new Error("ses_from_mismatch");
    const command = new SendEmailCommand({
      FromEmailAddress: this.configuration.from,
      Destination: { ToAddresses: [payload.recipient] },
      ConfigurationSetName:
        payload.configuration_set ?? this.configuration.configuration_set,
      Content: {
        Simple: {
          Subject: { Data: payload.subject, Charset: "UTF-8" },
          Body: {
            Html: { Data: payload.html, Charset: "UTF-8" },
            ...(payload.text
              ? { Text: { Data: payload.text, Charset: "UTF-8" } }
              : {}),
          },
        },
      },
    });
    const response = await this.client.send(command);
    if (!response.MessageId) throw new Error("ses_message_id_missing");
    return { provider_message_id: response.MessageId };
  }
}
