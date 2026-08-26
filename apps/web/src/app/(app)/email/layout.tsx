import { EmailNav } from "@/components/email/email-nav";

export default function EmailLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <EmailNav />
      {children}
    </div>
  );
}
