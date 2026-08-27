import { EmailNav } from "@/components/email/email-nav";

export default function EmailLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
      <EmailNav />
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
