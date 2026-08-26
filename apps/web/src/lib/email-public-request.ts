import { createHash, createVerify, timingSafeEqual } from "node:crypto";

export function resolveEmailFormCorsOrigin(
  requestOrigin: string | null,
  requestUrl: string,
  configuredOrigins = process.env.EMAIL_FORM_ALLOWED_ORIGINS ?? "",
) {
  if (!requestOrigin) return null;
  const allowed = configuredOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const ownOrigin = new URL(requestUrl).origin;
  return requestOrigin === ownOrigin || allowed.includes(requestOrigin)
    ? requestOrigin
    : null;
}

export function fingerprintEmailFormRequest(request: Request, formKey: string) {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const address = forwarded || request.headers.get("x-real-ip") || "unknown";
  const agent = request.headers.get("user-agent") || "unknown";
  return createHash("sha256")
    .update(`${formKey}:${address}:${agent}`)
    .digest("hex");
}

export function authorizeEmailEventWebhook(
  authorization: string | null,
  configuredSecret: string | undefined,
) {
  if (!configuredSecret || configuredSecret.length < 32) return false;
  const supplied = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const expectedBuffer = Buffer.from(configuredSecret);
  const suppliedBuffer = Buffer.from(supplied);
  return (
    expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer)
  );
}

type SnsEnvelope = Record<string, unknown>;
type SnsAuthorizationFailure =
  | "payload_invalid"
  | "topic_mismatch"
  | "envelope_invalid"
  | "certificate_fetch_failed"
  | "certificate_untrusted"
  | "certificate_too_large"
  | "signature_version_invalid"
  | "signature_invalid";

function isTrustedSnsCertificateUrl(value: unknown) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      /^(sns(?:\.[a-z0-9-]+)?\.amazonaws\.com|sns\.amazonaws\.com\.cn)$/i.test(
        url.hostname,
      ) &&
      url.pathname.endsWith(".pem")
    );
  } catch {
    return false;
  }
}

function snsStringToSign(envelope: SnsEnvelope) {
  const fields = ["Message", "MessageId"];
  if (envelope.Type === "SubscriptionConfirmation") {
    fields.push("SubscribeURL", "Timestamp", "Token", "TopicArn", "Type");
  } else if (typeof envelope.Subject === "string") {
    fields.push("Subject", "Timestamp", "TopicArn", "Type");
  } else {
    fields.push("Timestamp", "TopicArn", "Type");
  }
  return fields
    .map((field, index) => {
      const suffix = index === fields.length - 1 ? "" : "\n";
      return `${field}\n${String(envelope[field])}${suffix}`;
    })
    .join("");
}

function snsLegacyStringToSign(envelope: SnsEnvelope) {
  const fields = ["Message", "MessageId"];
  if (envelope.Type === "SubscriptionConfirmation") {
    fields.push("SubscribeURL", "Token", "Type", "Timestamp", "TopicArn");
  } else if (typeof envelope.Subject === "string") {
    fields.push("Subject", "Type", "Timestamp", "TopicArn");
  } else {
    fields.push("Type", "Timestamp", "TopicArn");
  }
  return fields.map((field) => `${field}\n${String(envelope[field])}\n`).join("");
}

function snsSubscriptionFiveFieldStringToSign(envelope: SnsEnvelope) {
  return ["Message", "MessageId", "Type", "Timestamp", "TopicArn"]
    .map((field) => `${field}\n${String(envelope[field])}\n`)
    .join("");
}

export async function authorizeSesSnsNotification(
  payload: unknown,
  configuredTopicArn: string | undefined,
  fetcher: typeof fetch = fetch,
  onFailure?: (reason: SnsAuthorizationFailure) => void,
) {
  const fail = (reason: SnsAuthorizationFailure) => {
    onFailure?.(reason);
    return false;
  };
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    return fail("payload_invalid");
  const envelope = payload as SnsEnvelope;
  if (!configuredTopicArn || envelope.TopicArn !== configuredTopicArn)
    return fail("topic_mismatch");
  if (
    !["Notification", "SubscriptionConfirmation"].includes(
      String(envelope.Type),
    ) ||
    typeof envelope.Message !== "string" ||
    typeof envelope.MessageId !== "string" ||
    typeof envelope.Timestamp !== "string" ||
    typeof envelope.Signature !== "string" ||
    (envelope.Type === "SubscriptionConfirmation" &&
      (typeof envelope.SubscribeURL !== "string" ||
        typeof envelope.Token !== "string"))
  )
    return fail("envelope_invalid");
  if (!isTrustedSnsCertificateUrl(envelope.SigningCertURL))
    return fail("certificate_untrusted");
  let certificateResponse: Response;
  try {
    certificateResponse = await fetcher(String(envelope.SigningCertURL), {
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    return fail("certificate_fetch_failed");
  }
  if (!certificateResponse.ok) return fail("certificate_fetch_failed");
  const certificate = await certificateResponse.text();
  if (certificate.length > 32_768) return fail("certificate_too_large");
  const signature = String(envelope.Signature);
  const algorithm = envelope.SignatureVersion === "1" ? "RSA-SHA1" :
    envelope.SignatureVersion === "2" ? "RSA-SHA256" : null;
  if (!algorithm) return fail("signature_version_invalid");
  try {
    const stringsToSign = [
      snsStringToSign(envelope),
      `${snsStringToSign(envelope)}\n`,
      snsLegacyStringToSign(envelope),
      ...(envelope.Type === "SubscriptionConfirmation"
        ? [snsSubscriptionFiveFieldStringToSign(envelope)]
        : []),
    ];
    const authorized = stringsToSign.some(
      (stringToSign) => {
        const verifier = createVerify(algorithm);
        verifier.update(stringToSign, "utf8");
        verifier.end();
        return verifier.verify(certificate, signature, "base64");
      },
    );
    return authorized ? true : fail("signature_invalid");
  } catch {
    return fail("signature_invalid");
  }
}

export function isSnsSubscriptionConfirmation(payload: unknown) {
  return (
    Boolean(payload) &&
    typeof payload === "object" &&
    !Array.isArray(payload) &&
    (payload as SnsEnvelope).Type === "SubscriptionConfirmation"
  );
}

export function readSnsSubscribeUrl(payload: unknown) {
  if (!isSnsSubscriptionConfirmation(payload)) return null;
  const value = (payload as SnsEnvelope).SubscribeURL;
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      !/^(sns(?:\.[a-z0-9-]+)?\.amazonaws\.com|sns\.amazonaws\.com\.cn)$/i.test(
        url.hostname,
      )
    )
      return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function unwrapSesNotification(
  payload: unknown,
): Record<string, unknown> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("event_payload_invalid");
  }
  const envelope = payload as Record<string, unknown>;
  if (envelope.Type === "Notification") {
    if (typeof envelope.Message !== "string")
      throw new Error("sns_message_invalid");
    const message: unknown = JSON.parse(envelope.Message);
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      throw new Error("sns_message_invalid");
    }
    return message as Record<string, unknown>;
  }
  return envelope;
}
