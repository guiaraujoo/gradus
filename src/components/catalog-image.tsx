import { Cog, Dumbbell } from "lucide-react";
import { catalogImageUrl, type CatalogImageVariant } from "@/lib/catalog-image-url";
import { cn } from "@/lib/utils";

type Props = {
  /** Caminho no Storage. null = sem foto: mostra o ícone no lugar. */
  path: string | null;
  /** Texto alternativo. Vazio quando o nome já aparece ao lado (foto decorativa). */
  alt?: string;
  variant?: CatalogImageVariant;
  kind?: "exercise" | "machine";
  /** Tamanho e forma do quadro (ex.: "size-14 rounded-xl"). */
  className?: string;
};

const SIZES = { thumb: 256, full: 1200 } as const;

/**
 * Foto de exercício ou máquina no estilo do Gradus: preto e branco com
 * contraste alto, como nas fotos editoriais da identidade visual. O arquivo
 * original continua colorido no Storage; o tratamento é só visual.
 *
 * Usa <img> com loading="lazy" em vez de next/image: as fotos já são
 * reduzidas e convertidas para WebP no upload (miniatura de 256 px para
 * listas), então não precisam do otimizador da Vercel nem de configuração
 * de domínios remotos.
 */
export function CatalogImage({ path, alt = "", variant = "thumb", kind = "exercise", className }: Props) {
  const src = path ? catalogImageUrl(path, variant) : null;
  const Icon = kind === "machine" ? Cog : Dumbbell;

  return (
    <span className={cn("relative block shrink-0 overflow-hidden bg-ink-line", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- ver comentário acima
        <img
          src={src}
          alt={alt}
          width={SIZES[variant]}
          height={variant === "thumb" ? SIZES.thumb : Math.round(SIZES.full * 0.75)}
          loading="lazy"
          decoding="async"
          className="size-full object-cover grayscale contrast-125"
        />
      ) : (
        <span className="flex size-full items-center justify-center text-stone" aria-hidden>
          <Icon className="size-1/2 max-h-10 max-w-10" strokeWidth={1.75} />
        </span>
      )}
    </span>
  );
}
