"use client";

import { useActionState, useState } from "react";
import { MailCheck } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { WeighInDaysPicker } from "@/components/weigh-in-days";
import { changeEmail, changePassword, updateProfileData, type ProfileFormState } from "./actions";

function FormError({ state }: { state: ProfileFormState }) {
  return state.error ? (
    <p role="alert" className="text-sm text-danger">
      {state.error}
    </p>
  ) : null;
}

/** Nome e dias de referência para a pesagem. */
export function ProfileDataForm({ name, weekdays }: { name: string; weekdays: number[] }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(updateProfileData, {});
  const [days, setDays] = useState(weekdays);

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Nome"
        name="name"
        autoComplete="name"
        maxLength={60}
        defaultValue={state.values?.name ?? name}
        errors={state.fieldErrors?.name}
        required
      />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-paper">Dias de pesagem</p>
        <WeighInDaysPicker value={days} onChange={setDays} describedBy="weekday-hint" />
        {days.map((day) => (
          <input key={day} type="hidden" name="weekdays" value={day} />
        ))}
        <p id="weekday-hint" className="text-xs text-stone">
          Escolha quantos dias quiser, ou nenhum. É só um lembrete: você pode registrar o peso em qualquer dia.
        </p>
      </div>
      <FormError state={state} />
      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Salvando…" : "Salvar dados"}
      </Button>
    </form>
  );
}

/** Novo e-mail, confirmado pela senha atual. */
export function EmailForm() {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(changeEmail, {});

  if (state.message) {
    return (
      <div role="status" className="flex gap-3 rounded-xl bg-ink p-4 ring-1 ring-acid">
        <MailCheck className="size-5 shrink-0 text-acid" aria-hidden />
        <p className="text-sm">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Novo e-mail"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="voce@email.com"
        defaultValue={state.values?.email}
        errors={state.fieldErrors?.email}
        required
      />
      <FormField
        label="Senha atual"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        errors={state.fieldErrors?.currentPassword}
        required
      />
      <FormError state={state} />
      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Enviando…" : "Alterar e-mail"}
      </Button>
    </form>
  );
}

/** Nova senha, confirmada pela senha atual. */
export function PasswordForm() {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(changePassword, {});

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormField
        label="Senha atual"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        errors={state.fieldErrors?.currentPassword}
        required
      />
      <FormField
        label="Nova senha"
        name="password"
        type="password"
        autoComplete="new-password"
        aria-describedby={state.fieldErrors?.password ? undefined : "password-hint"}
        errors={state.fieldErrors?.password}
        required
      />
      {state.fieldErrors?.password ? null : (
        <p id="password-hint" className="-mt-3 text-xs text-stone">
          Pelo menos 8 caracteres.
        </p>
      )}
      <FormField
        label="Confirme a nova senha"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        errors={state.fieldErrors?.confirmPassword}
        required
      />
      <FormError state={state} />
      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Salvando…" : "Alterar senha"}
      </Button>
    </form>
  );
}
