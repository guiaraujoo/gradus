import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // Guarda no navegador, por 60 s, as telas já abertas: voltar para uma aba
    // é instantâneo. Salvar algo (Server Actions com revalidatePath) limpa
    // esse cache, então os dados mostrados continuam atualizados.
    staleTimes: {
      dynamic: 60,
    },
    serverActions: {
      // Fotos do catálogo: até 4 MB por arquivo (a Vercel aceita 4,5 MB por requisição).
      bodySizeLimit: "4.5mb",
    },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
