"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { CardioIcon } from "@/components/cardio-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CARDIO_MODALITIES, levelLabel, modalityConfig, type CardioModality } from "@/lib/cardio";
import { cn } from "@/lib/utils";
import type { CardioFormState } from "./actions";


type SegmentValues = { durationMinutes: string; speedKmh: string; inclinePercent: string; intensity: string };

export type CardioFormValues = {
  modality: CardioModality;
  performedAt: string;
  durationMinutes: string;
  distanceKm: string;
  notes: string;
  segments: SegmentValues[];
};

const emptySegment: SegmentValues = { durationMinutes: "", speedKmh: "", inclinePercent: "", intensity: "" };

type Props = {
  action: (prev: CardioFormState, formData: FormData) => Promise<CardioFormState>;
  /** Agora, no fuso local: limite do campo de data. */
  now: string;
  defaultValues?: CardioFormValues;
  submitLabel: string;
};

const toNumber = (value: string) => {
  const parsed = Number(value.replace(",", "."));
  return value.trim() === "" || Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Registro de cardio (F12). Os campos se adaptam à modalidade, e cada
 * mudança de velocidade ou intensidade vira um trecho com a sua duração.
 *
 * O envio é feito à mão (onSubmit) e não pela prop action do <form>: assim o
 * React não limpa o formulário, que é todo controlado, quando há erro.
 */
export function CardioForm({ action, now, defaultValues, submitLabel }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  const [values, setValues] = useState<CardioFormValues>(
    defaultValues ?? {
      modality: "esteira",
      performedAt: now,
      durationMinutes: "",
      distanceKm: "",
      notes: "",
      segments: [{ ...emptySegment }],
    },
  );

  const config = modalityConfig(values.modality);
  const hasPace = config.speed || config.incline || config.level;
  const multiple = values.segments.length > 1;
  const errors = state.fieldErrors ?? {};
  const total = values.segments.reduce((sum, segment) => sum + toNumber(segment.durationMinutes), 0);

  const set = <K extends keyof CardioFormValues>(key: K, value: CardioFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const setSegment = (index: number, key: keyof SegmentValues, value: string) =>
    setValues((current) => ({
      ...current,
      segments: current.segments.map((segment, position) => (position === index ? { ...segment, [key]: value } : segment)),
    }));

  function addSegment() {
    setValues((current) => {
      const segments = [...current.segments];
      // Ao dividir em trechos, o primeiro fica com a duração já informada
      if (segments.length === 1 && segments[0].durationMinutes === "" && current.durationMinutes !== "") {
        segments[0] = { ...segments[0], durationMinutes: current.durationMinutes };
      }
      const last = segments[segments.length - 1];
      return { ...current, segments: [...segments, { ...last, durationMinutes: "" }] };
    });
  }

  function removeSegment(index: number) {
    setValues((current) => {
      const segments = current.segments.filter((_, position) => position !== index);
      // Voltou a um trecho só: a duração dele vira a duração total
      if (segments.length === 1) {
        const minutes = current.segments.reduce((sum, segment) => sum + toNumber(segment.durationMinutes), 0);
        return {
          ...current,
          durationMinutes: minutes > 0 ? String(minutes).replace(".", ",") : current.durationMinutes,
          segments: [{ ...segments[0], durationMinutes: "" }],
        };
      }
      return { ...current, segments };
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData();
    formData.set("modality", values.modality);
    formData.set("performedAt", values.performedAt);
    formData.set("durationMinutes", multiple ? "" : values.durationMinutes);
    formData.set("distanceKm", config.distance ? values.distanceKm : "");
    formData.set("notes", values.notes);
    formData.set("segments", JSON.stringify(hasPace || multiple ? values.segments : []));
    startTransition(() => dispatch(formData));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-medium">Modalidade</legend>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Modalidade">
          {CARDIO_MODALITIES.map((item) => {
            const selected = item.value === values.modality;
            return (
              <button
                key={item.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set("modality", item.value)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-semibold ring-1 transition-colors",
                  selected ? "bg-acid text-ink ring-acid" : "bg-ink-soft text-stone ring-ink-line hover:text-paper",
                )}
              >
                <CardioIcon modality={item.value} className="size-5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field id="performedAt" label="Data e hora" error={errors.performedAt} className="col-span-2">
          {(props) => (
            <Input
              {...props}
              type="datetime-local"
              max={now}
              value={values.performedAt}
              onChange={(event) => set("performedAt", event.target.value)}
            />
          )}
        </Field>
        <Field id="durationMinutes" label="Duração (min)" error={errors.durationMinutes}>
          {(props) =>
            multiple ? (
              <output id={props.id} className="flex h-12 items-center gap-1.5 whitespace-nowrap rounded-xl bg-ink px-4 text-base font-semibold">
                {total > 0 ? `${new Intl.NumberFormat("pt-BR").format(total)} min` : "—"}
                <span className="text-xs font-normal text-stone">soma</span>
              </output>
            ) : (
              <Input
                {...props}
                inputMode="decimal"
                placeholder="30"
                value={values.durationMinutes}
                onChange={(event) => set("durationMinutes", event.target.value)}
              />
            )
          }
        </Field>
        {config.distance ? (
          <Field id="distanceKm" label="Distância (km)" error={errors.distanceKm}>
            {(props) => (
              <Input
                {...props}
                inputMode="decimal"
                // "Opcional" fica no campo para o rótulo caber numa linha, alinhado à duração
                placeholder="Opcional"
                value={values.distanceKm}
                onChange={(event) => set("distanceKm", event.target.value)}
              />
            )}
          </Field>
        ) : null}
      </div>

      {hasPace ? (
        <section aria-labelledby="ritmo-titulo" className="flex flex-col gap-3">
          <div>
            <h2 id="ritmo-titulo" className="text-sm font-medium">
              {[config.speed && "Velocidade", config.incline && "inclinação", config.level && (values.modality === "outro" ? "esforço" : "nível")]
                .filter(Boolean)
                .join(", ")
                .replace(/^./, (letter) => letter.toUpperCase())}
            </h2>
            <p className="text-xs text-stone">
              {multiple
                ? "Cada trecho tem a sua duração. O total é a soma."
                : "Mudou o ritmo no meio? Adicione um trecho para cada mudança."}
            </p>
          </div>
          <ol className="flex flex-col gap-2">
            {values.segments.map((segment, index) => (
              <li key={index} className="flex flex-col gap-2 rounded-xl bg-ink p-3">
                {multiple ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-stone">Trecho {index + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-stone"
                      onClick={() => removeSegment(index)}
                      aria-label={`Remover trecho ${index + 1}`}
                    >
                      <X className="size-4" aria-hidden />
                    </Button>
                  </div>
                ) : null}
                <div className="grid grid-cols-3 gap-2">
                  {multiple ? (
                    <SegmentInput
                      label="Min"
                      value={segment.durationMinutes}
                      error={errors[`segments.${index}.durationMinutes`]}
                      onChange={(value) => setSegment(index, "durationMinutes", value)}
                      describe={`Duração do trecho ${index + 1} em minutos`}
                    />
                  ) : null}
                  {config.speed ? (
                    <SegmentInput
                      label="km/h"
                      value={segment.speedKmh}
                      error={errors[`segments.${index}.speedKmh`]}
                      onChange={(value) => setSegment(index, "speedKmh", value)}
                      describe={`Velocidade${multiple ? ` do trecho ${index + 1}` : ""} em km/h`}
                    />
                  ) : null}
                  {config.incline ? (
                    <SegmentInput
                      label="Incl. %"
                      value={segment.inclinePercent}
                      error={errors[`segments.${index}.inclinePercent`]}
                      onChange={(value) => setSegment(index, "inclinePercent", value)}
                      describe={`Inclinação${multiple ? ` do trecho ${index + 1}` : ""} em porcentagem`}
                    />
                  ) : null}
                  {config.level ? (
                    <SegmentInput
                      label={values.modality === "outro" ? "Esforço" : "Nível"}
                      value={segment.intensity}
                      error={errors[`segments.${index}.intensity`]}
                      onChange={(value) => setSegment(index, "intensity", value)}
                      describe={`${levelLabel(values.modality)}${multiple ? ` do trecho ${index + 1}` : ""}`}
                      numeric
                    />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          <Button type="button" variant="secondary" size="sm" onClick={addSegment} disabled={values.segments.length >= 30}>
            <Plus className="size-4" aria-hidden />
            Mudança de ritmo
          </Button>
        </section>
      ) : null}

      <Field id="notes" label="Observação" hint="opcional" error={errors.notes}>
        {(props) => (
          <Textarea
            {...props}
            maxLength={300}
            placeholder="Ex.: intervalado, 1 min forte / 2 min leve"
            value={values.notes}
            onChange={(event) => set("notes", event.target.value)}
          />
        )}
      </Field>

      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : Object.keys(errors).length > 0 ? (
        <p role="alert" className="text-sm text-danger">
          Confira os campos destacados.
        </p>
      ) : null}

      <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
        {pending ? "Salvando…" : submitLabel}
      </Button>
    </form>
  );
}

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode;
};

function Field({ id, label, hint, error, className, children }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>
        {label} {hint ? <span className="text-stone">({hint})</span> : null}
      </Label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-erro` : undefined })}
      {error ? (
        <p id={`${id}-erro`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function SegmentInput({
  label,
  value,
  error,
  onChange,
  describe,
  numeric,
}: {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  describe: string;
  numeric?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-stone">
      {label}
      <Input
        aria-label={describe}
        inputMode={numeric ? "numeric" : "decimal"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        title={error}
        className="h-11 px-2 text-center text-base font-semibold normal-case tracking-normal"
      />
      {error ? <span className="text-[11px] normal-case tracking-normal text-danger">{error}</span> : null}
    </label>
  );
}
