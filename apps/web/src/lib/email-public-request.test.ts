import { createSign, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  authorizeEmailEventWebhook,
  authorizeSesSnsNotification,
  resolveEmailFormCorsOrigin,
  readSnsSubscribeUrl,
  unwrapSesNotification,
} from "./email-public-request";

describe("email public request guards", () => {
  it("permite somente a própria origem ou allowlist explícita", () => {
    const url = "https://rhub.example/api/public/email/forms/key";
    expect(resolveEmailFormCorsOrigin("https://rhub.example", url, "")).toBe(
      "https://rhub.example",
    );
    expect(
      resolveEmailFormCorsOrigin(
        "https://landing.example",
        url,
        "https://landing.example",
      ),
    ).toBe("https://landing.example");
    expect(
      resolveEmailFormCorsOrigin("https://evil.example", url, ""),
    ).toBeNull();
  });

  it("valida o bearer secret sem aceitar configuração fraca", () => {
    const secret = "a".repeat(32);
    expect(authorizeEmailEventWebhook(`Bearer ${secret}`, secret)).toBe(true);
    expect(authorizeEmailEventWebhook("Bearer errado", secret)).toBe(false);
    expect(authorizeEmailEventWebhook("Bearer curto", "curto")).toBe(false);
  });

  it("desembrulha uma notificação SNS sem alterar o evento SES", () => {
    expect(
      unwrapSesNotification({
        Type: "Notification",
        Message: JSON.stringify({
          eventType: "Delivery",
          mail: { messageId: "m-1" },
        }),
      }),
    ).toMatchObject({ eventType: "Delivery", mail: { messageId: "m-1" } });
  });

  it("valida assinatura SNS e restringe o tópico configurado", async () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    });
    const envelope = {
      Type: "Notification",
      MessageId: "sns-message-1",
      TopicArn: "arn:aws:sns:sa-east-1:123456789012:rhub-ses-events",
      Message: JSON.stringify({ eventType: "Delivery" }),
      Timestamp: "2026-08-26T17:00:00.000Z",
      SignatureVersion: "2",
      SigningCertURL:
        "https://sns.sa-east-1.amazonaws.com/SimpleNotificationService.pem",
    };
    const stringToSign = ["Message", "MessageId", "Timestamp", "TopicArn", "Type"]
      .map(
        (field, index, fields) =>
          `${field}\n${envelope[field as keyof typeof envelope]}${
            index === fields.length - 1 ? "" : "\n"
          }`,
      )
      .join("");
    const signer = createSign("RSA-SHA256");
    signer.update(stringToSign);
    signer.end();
    const signed = {
      ...envelope,
      Signature: signer.sign(privateKey).toString("base64"),
    };
    const fetcher = async () =>
      new Response(publicKey.export({ type: "spki", format: "pem" }));
    await expect(
      authorizeSesSnsNotification(
        signed,
        envelope.TopicArn,
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(true);
    const canonicalTrailingSigner = createSign("RSA-SHA256");
    canonicalTrailingSigner.update(`${stringToSign}\n`);
    canonicalTrailingSigner.end();
    await expect(
      authorizeSesSnsNotification(
        {
          ...envelope,
          Signature: canonicalTrailingSigner.sign(privateKey).toString("base64"),
        },
        envelope.TopicArn,
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(true);
    const legacySigner = createSign("RSA-SHA256");
    legacySigner.update(
      ["Message", "MessageId", "Type", "Timestamp", "TopicArn"]
        .map((field) => `${field}\n${envelope[field as keyof typeof envelope]}\n`)
        .join(""),
    );
    legacySigner.end();
    await expect(
      authorizeSesSnsNotification(
        {
          ...envelope,
          Signature: legacySigner.sign(privateKey).toString("base64"),
        },
        envelope.TopicArn,
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(true);
    await expect(
      authorizeSesSnsNotification(
        signed,
        "arn:aws:sns:sa-east-1:123456789012:other-topic",
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(false);
    const confirmation = {
      Type: "SubscriptionConfirmation",
      MessageId: "sns-confirmation-1",
      TopicArn: envelope.TopicArn,
      Message: "You have chosen to subscribe.",
      SubscribeURL: "https://sns.sa-east-1.amazonaws.com/confirm?token=abc",
      Token: "abc",
      Timestamp: envelope.Timestamp,
      SignatureVersion: "2",
      SigningCertURL: envelope.SigningCertURL,
    };
    const confirmationSigner = createSign("RSA-SHA256");
    confirmationSigner.update(
      ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"]
        .map(
          (field, index, fields) =>
            `${field}\n${confirmation[field as keyof typeof confirmation]}${
              index === fields.length - 1 ? "" : "\n"
            }`,
        )
        .join(""),
    );
    confirmationSigner.end();
    await expect(
      authorizeSesSnsNotification(
        {
          ...confirmation,
          Signature: confirmationSigner.sign(privateKey).toString("base64"),
        },
        envelope.TopicArn,
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(true);
    const fiveFieldSigner = createSign("RSA-SHA256");
    fiveFieldSigner.update(
      ["Message", "MessageId", "Type", "Timestamp", "TopicArn"]
        .map(
          (field) =>
            `${field}\n${confirmation[field as keyof typeof confirmation]}\n`,
        )
        .join(""),
    );
    fiveFieldSigner.end();
    await expect(
      authorizeSesSnsNotification(
        {
          ...confirmation,
          Signature: fiveFieldSigner.sign(privateKey).toString("base64"),
        },
        envelope.TopicArn,
        fetcher as typeof fetch,
      ),
    ).resolves.toBe(true);
    expect(
      readSnsSubscribeUrl({
        Type: "SubscriptionConfirmation",
        SubscribeURL: "https://sns.sa-east-1.amazonaws.com/confirm",
      }),
    ).toBe("https://sns.sa-east-1.amazonaws.com/confirm");
  });
});
