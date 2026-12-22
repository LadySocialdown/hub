import { auth } from "@clerk/nextjs/server";
import { Header } from "@/components/layout/Header";
import { FeedbackButton } from "@/components/beta/FeedbackButton";
import { ensureAccount } from "@/lib/account";
import { getBetaStatus } from "@/lib/beta";
import { isFounder } from "@/lib/studio/credits";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();
  if (userId) await ensureAccount(userId);
  const [beta, founder] = userId ? await Promise.all([getBetaStatus(userId), isFounder(userId)]) : [null, false];
  return (
    <>
      <div className="print:hidden">
        <Header />
      </div>
      <main className="flex-1 bg-[var(--sable)] print:bg-white">{children}</main>
      {(beta?.beta || founder) && <FeedbackButton until={beta?.beta ? beta.until : null} />}
    </>
  );
}
