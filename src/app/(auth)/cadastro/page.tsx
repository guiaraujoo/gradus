import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignupPage() {
  return (
    <>
      <header className="flex flex-col gap-3">
        <h1 className="font-display text-6xl uppercase leading-[0.9]">
          Cada série
          <br />
          <span className="text-acid">conta.</span>
        </h1>
        <p className="text-stone">Crie sua conta e comece a registrar sua evolução.</p>
      </header>

      <SignupForm />

      <p className="text-center text-sm text-stone">
        Já tem conta?{" "}
        <Link href="/login" className="hit-area font-semibold text-paper underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </>
  );
}
