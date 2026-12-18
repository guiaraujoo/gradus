"use client";

// Substitui o layout raiz quando ele mesmo falha: não tem o CSS do app,
// por isso os estilos ficam aqui, com as cores da identidade visual.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 16,
          padding: 24,
          background: "#171717",
          color: "#F1EFE8",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <title>Erro · Gradus</title>
        <h1 style={{ margin: 0, fontSize: 40, textTransform: "uppercase", lineHeight: 0.95 }}>Algo deu errado</h1>
        <p style={{ margin: 0, color: "#77776F" }}>Seus registros continuam salvos. Tente carregar de novo.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            height: 48,
            border: 0,
            borderRadius: 12,
            background: "#B9F451",
            color: "#171717",
            fontSize: 16,
            fontWeight: 600,
          }}
        >
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
