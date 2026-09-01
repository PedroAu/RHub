import type { StatusTone } from "@/components/ui/layout";

export function emailStatusTone(status: string): StatusTone {
  if (["completed", "active", "delivered"].includes(status)) return "success";
  if (["running", "queued", "scheduled", "sent"].includes(status)) return "info";
  if (["failed", "bounced", "complaint", "cancelled"].includes(status)) return "danger";
  return "neutral";
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
