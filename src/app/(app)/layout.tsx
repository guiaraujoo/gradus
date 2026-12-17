import { BottomNav } from "@/components/bottom-nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-28">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
