import { CahierNav } from "@/components/cahier/CahierNav";

export default function CahierLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 pb-16 pt-7 sm:px-8">
      <CahierNav />
      {children}
    </div>
  );
}
