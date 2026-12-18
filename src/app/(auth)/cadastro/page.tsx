import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignupPage() {
  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[2.75rem] uppercase leading-[0.9]">
          Cada série
          <br />
          <span className="text-acid">conta.</span>
        </h1>
        {/* Em telas baixas o texto de apoio some para o formulário caber sem rolar. */}
        <p className="text-stone [@media(max-height:680px)]:hidden">Crie sua conta e comece a registrar sua evolução.</p>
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
