import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[2.75rem] uppercase leading-[0.9]">
          Bora
          <br />
          <span className="text-acid">treinar.</span>
        </h1>
        <p className="text-stone">Entre para registrar seu treino de hoje.</p>
      </header>

      <Suspense>
        <LoginForm />
      </Suspense>

      <p className="text-center text-sm text-stone">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="hit-area font-semibold text-paper underline underline-offset-4">
          Criar conta
        </Link>
      </p>
    </>
  );
}
