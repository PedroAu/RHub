import { describe, expect, it, vi } from "vitest";
import { SendEmailCommand, type SESv2Client } from "@aws-sdk/client-sesv2";
import {
  SesTransportAdapter,
  assertSesReady,
  mapSesEventToStatus,
  mapSesPayloadToStatus,
  readSesConfiguration,
  resolveDeliveryEventStatus,
} from "../src/index.ts";

describe("EMAIL-3 SES transport", () => {
  it("fails closed when identity or production approval is missing", () => {
    expect(() =>
      assertSesReady(
        readSesConfiguration({
          AWS_REGION: "us-east-1",
          EMAIL_FROM_ADDRESS: "sender@example.com",
          SES_ENVIRONMENT: "production",
          SES_IDENTITY_VERIFIED: "false",
          SES_PRODUCTION_APPROVED: "false",
        }),
      ),
    ).toThrow("ses_not_ready:SES_IDENTITY_VERIFIED,SES_PRODUCTION_APPROVED");
  });

  it("maps SES events to the frozen delivery states", () => {
    expect(mapSesEventToStatus("Delivery")).toBe("delivered");
    expect(mapSesEventToStatus("Complaint")).toBe("complaint");
    expect(mapSesEventToStatus("unknown-provider-event")).toBe("failed");
    expect(
      mapSesPayloadToStatus({
        eventType: "Bounce",
        bounce: { bounceType: "Transient" },
      }),
    ).toBe("failed");
    expect(
      mapSesPayloadToStatus({
        eventType: "Bounce",
        bounce: { bounceType: "Permanent" },
      }),
    ).toBe("bounced");
    expect(resolveDeliveryEventStatus("complaint", "delivered")).toBe(
      "complaint",
    );
    expect(resolveDeliveryEventStatus("delivered", "bounced")).toBe("bounced");
  });

  it("keeps the AWS SDK behind the adapter and returns MessageId", async () => {
    const send = vi.fn().mockResolvedValue({ MessageId: "ses-message-123" });
    const adapter = new SesTransportAdapter({
      configuration: {
        region: "us-east-1",
        from: "sender@example.com",
        environment: "sandbox",
        identity_verified: true,
        production_approved: false,
      },
      client: { send } as unknown as SESv2Client,
    });
    const result = await adapter.send({
      internal_delivery_id: "00000000-0000-4000-8000-000000000001",
      recipient: "recipient@example.com",
      from: "sender@example.com",
      subject: "Olá",
      html: "<p>Olá</p>",
    });
    expect(result).toEqual({ provider_message_id: "ses-message-123" });
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0]).toBeInstanceOf(SendEmailCommand);
  });

  it("rejeita remetente diferente da identidade SES configurada", async () => {
    const adapter = new SesTransportAdapter({
      configuration: {
        region: "us-east-1",
        from: "sender@example.com",
        environment: "sandbox",
        identity_verified: true,
        production_approved: false,
      },
      client: { send: vi.fn() } as unknown as SESv2Client,
    });
    await expect(
      adapter.send({
        internal_delivery_id: "00000000-0000-4000-8000-000000000001",
        recipient: "recipient@example.com",
        from: "other@example.com",
        subject: "Olá",
        html: "<p>Olá</p>",
      }),
    ).rejects.toThrow("ses_from_mismatch");
  });
});
