import { Header } from "@/components/layout/Header";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="print:hidden">
        <Header />
      </div>
      <main className="flex-1 bg-[var(--sable)] print:bg-white">{children}</main>
    </>
  );
}
