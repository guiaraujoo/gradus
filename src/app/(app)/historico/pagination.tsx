import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** "Ver mais antigos" / "Voltar aos mais recentes", com paginação por data. */
export function HistoryPagination({
  basePath,
  nextCursor,
  isFirstPage,
  olderLabel,
}: {
  basePath: string;
  nextCursor: string | null;
  isFirstPage: boolean;
  olderLabel: string;
}) {
  if (!nextCursor && isFirstPage) return null;
  return (
    <div className="flex flex-col gap-2">
      {nextCursor ? (
        <Link
          href={`${basePath}?antes=${encodeURIComponent(nextCursor)}`}
          className={buttonVariants({ variant: "secondary", className: "w-full" })}
        >
          {olderLabel}
        </Link>
      ) : (
        <p className="text-center text-sm text-stone">Você chegou ao primeiro registro.</p>
      )}
      {!isFirstPage ? (
        <Link href={basePath} className={buttonVariants({ variant: "ghost", className: "w-full" })}>
          Voltar aos mais recentes
        </Link>
      ) : null}
    </div>
  );
}
