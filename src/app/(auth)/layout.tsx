import { LogoWordmark } from "@/components/logo";
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-10 px-6 py-12">
      <LogoWordmark title="Gradus" className="h-7 w-auto self-start text-paper" />
      {children}
    </main>
  );
}
