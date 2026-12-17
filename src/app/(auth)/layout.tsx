export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-10 px-6 py-12">
      <p className="font-display text-2xl uppercase tracking-wide text-acid">Gradus</p>
      {children}
    </main>
  );
}
