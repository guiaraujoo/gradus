"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { CatalogImage } from "@/components/catalog-image";
import { cn } from "@/lib/utils";

/** Mesmas regras do servidor (src/lib/catalog-images.ts), só para avisar antes do envio. */
const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp";

type Props = {
  /** Foto já salva (edição). */
  currentPath?: string | null;
  kind: "exercise" | "machine";
  errors?: string[];
};

/**
 * Campo de foto dos cadastros do catálogo: mostra a foto atual ou a prévia
 * do arquivo escolhido, já com o tratamento preto e branco do site.
 * Envia os campos "image" (arquivo) e "removeImage" ("on" para tirar a foto).
 */
export function ImageField({ currentPath = null, kind, errors }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setClientError(null);
    if (!file) return setPreview(null);
    if (!ACCEPT.split(",").includes(file.type)) {
      event.target.value = "";
      setPreview(null);
      return setClientError("Use uma foto JPG, PNG ou WebP.");
    }
    if (file.size > MAX_BYTES) {
      event.target.value = "";
      setPreview(null);
      return setClientError("A foto pode ter no máximo 4 MB.");
    }
    setRemove(false);
    setPreview(URL.createObjectURL(file));
  }

  function clearNewFile() {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
  }

  const showCurrent = !preview && currentPath && !remove;
  const message = clientError ?? errors?.[0];
  const label = kind === "machine" ? "Foto da máquina" : "Foto do exercício";

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">
        {label} <span className="text-stone">(opcional)</span>
      </legend>

      <div className="flex items-center gap-4">
        {preview ? (
          <span className="relative block size-24 shrink-0 overflow-hidden rounded-2xl bg-ink-line">
            {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) */}
            <img src={preview} alt="Prévia da nova foto" className="size-full object-cover grayscale contrast-125" />
          </span>
        ) : (
          <CatalogImage
            path={showCurrent ? currentPath : null}
            alt={showCurrent ? "Foto atual" : ""}
            kind={kind}
            className="size-24 rounded-2xl"
          />
        )}

        <div className="flex min-w-0 flex-col items-start gap-2">
          <label
            htmlFor={id}
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-ink-soft px-4 text-sm font-semibold ring-1 ring-ink-line hover:bg-ink-line",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-acid",
            )}
          >
            <ImagePlus className="size-4" aria-hidden />
            {preview || showCurrent ? "Trocar foto" : "Escolher foto"}
            <input
              ref={inputRef}
              id={id}
              type="file"
              name="image"
              accept={ACCEPT}
              onChange={onChange}
              aria-invalid={message ? true : undefined}
              aria-describedby={`${id}-ajuda`}
              className="sr-only text-base"
            />
          </label>
          {preview ? (
            <button type="button" onClick={clearNewFile} className="hit-area text-sm text-stone underline hover:text-paper">
              Cancelar foto nova
            </button>
          ) : currentPath ? (
            <label className="flex items-center gap-2 text-sm text-stone">
              <input
                type="checkbox"
                name="removeImage"
                checked={remove}
                onChange={(event) => setRemove(event.target.checked)}
                className="size-4 accent-[#b9f451]"
              />
              Remover foto
            </label>
          ) : null}
        </div>
      </div>

      <p id={`${id}-ajuda`} className="text-xs text-stone">
        JPG, PNG ou WebP até 4 MB. A foto é reduzida e convertida automaticamente.
      </p>
      {message ? <p className="text-sm text-danger">{message}</p> : null}
    </fieldset>
  );
}

const submissionKeys = new WeakMap<object, number>();
let lastKey = 0;

/**
 * Chave que muda a cada resposta do servidor. O React limpa o formulário
 * depois do envio (inclusive o arquivo escolhido); recriar o ImageField com
 * essa chave tira a prévia que ficaria apontando para um arquivo descartado.
 */
export function submissionKey(state: object) {
  if (!submissionKeys.has(state)) submissionKeys.set(state, ++lastKey);
  return submissionKeys.get(state);
}
