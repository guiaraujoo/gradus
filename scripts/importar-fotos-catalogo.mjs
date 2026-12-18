#!/usr/bin/env node
/*
 * Importa as ilustrações de supabase/fotos-catalogo/ para os exercícios do
 * catálogo (uso único, ou para repetir depois de trocar as imagens).
 *
 * Uso (na raiz do projeto, com o .env.local preenchido):
 *   node --env-file=.env.local scripts/importar-fotos-catalogo.mjs
 *   node --env-file=.env.local scripts/importar-fotos-catalogo.mjs --substituir
 *
 * Entra com uma conta ADMIN (e-mail e senha pedidos no terminal) usando só a
 * chave pública: quem libera o envio e a gravação é o RLS, como no site.
 * Nenhuma chave secreta é necessária.
 *
 * Cada imagem passa pelo mesmo tratamento do upload do site (WebP até 1200 px
 * + miniatura de 256 px, sem metadados). Exercícios que já têm foto são
 * pulados, a não ser com --substituir.
 */
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "supabase", "fotos-catalogo");
const BUCKET = "catalogo";
const substituir = process.argv.includes("--substituir");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (rode com --env-file=.env.local).");
  process.exit(1);
}

function perguntar(texto, oculto = false) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (oculto) {
    rl._writeToOutput = (s) => {
      if (s.startsWith(texto)) rl.output.write(texto);
    };
  }
  return new Promise((resolve) =>
    rl.question(texto, (resposta) => {
      rl.close();
      if (oculto) process.stdout.write("\n");
      resolve(resposta.trim());
    }),
  );
}

const thumbPathOf = (p) => p.replace(/\.webp$/, "_thumb.webp");

async function converter(arquivo) {
  const input = await readFile(arquivo);
  const base = () => sharp(input).rotate();
  return Promise.all([
    base().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
    base().resize(256, 256, { fit: "cover", position: "attention" }).webp({ quality: 75 }).toBuffer(),
  ]);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

const email = process.env.GRADUS_ADMIN_EMAIL || (await perguntar("E-mail do admin: "));
const senha = process.env.GRADUS_ADMIN_PASSWORD || (await perguntar("Senha: ", true));
const { data: login, error: loginError } = await supabase.auth.signInWithPassword({ email, password: senha });
if (loginError) {
  console.error(`Não foi possível entrar: ${loginError.message}`);
  process.exit(1);
}

const { data: perfil } = await supabase.from("profiles").select("role").eq("id", login.user.id).maybeSingle();
if (perfil?.role !== "admin") {
  console.error("Esta conta não é admin. Entre com uma conta de administrador.");
  await supabase.auth.signOut();
  process.exit(1);
}

const mapa = JSON.parse(await readFile(path.join(PASTA, "exercicios.json"), "utf8"));

const { data: exercicios, error: listaError } = await supabase
  .from("exercises")
  .select("id, name, image_path")
  .is("owner_id", null);
if (listaError) {
  console.error(`Erro ao ler o catálogo: ${listaError.message}`);
  process.exit(1);
}
const porNome = new Map(exercicios.map((e) => [e.name.toLocaleLowerCase("pt-BR"), e]));

const resumo = { enviados: 0, pulados: 0, naoEncontrados: [], erros: [] };
const storage = supabase.storage.from(BUCKET);
const opcoes = { contentType: "image/webp", cacheControl: "31536000", upsert: false };

for (const [arquivo, nome] of Object.entries(mapa)) {
  const exercicio = porNome.get(nome.toLocaleLowerCase("pt-BR"));
  if (!exercicio) {
    resumo.naoEncontrados.push(nome);
    continue;
  }
  if (exercicio.image_path && !substituir) {
    resumo.pulados++;
    continue;
  }

  try {
    const [full, thumb] = await converter(path.join(PASTA, arquivo));
    const destino = `exercicios/${exercicio.id}/${randomUUID()}.webp`;

    const { error: e1 } = await storage.upload(destino, full, opcoes);
    if (e1) throw new Error(e1.message);
    const { error: e2 } = await storage.upload(thumbPathOf(destino), thumb, opcoes);
    if (e2) {
      await storage.remove([destino]);
      throw new Error(e2.message);
    }

    const { error: e3 } = await supabase.from("exercises").update({ image_path: destino }).eq("id", exercicio.id);
    if (e3) {
      await storage.remove([destino, thumbPathOf(destino)]);
      throw new Error(e3.message);
    }

    if (exercicio.image_path) await storage.remove([exercicio.image_path, thumbPathOf(exercicio.image_path)]);
    resumo.enviados++;
    console.log(`✓ ${nome}`);
  } catch (erro) {
    resumo.erros.push(`${nome}: ${erro.message}`);
    console.error(`✗ ${nome}: ${erro.message}`);
  }
}

await supabase.auth.signOut();

console.log(`\nEnviadas: ${resumo.enviados} · Já tinham foto (puladas): ${resumo.pulados}`);
if (resumo.naoEncontrados.length) {
  console.log(`Não encontrados no catálogo (confira o nome): ${resumo.naoEncontrados.join(", ")}`);
}
if (resumo.erros.length) {
  console.log(`Com erro: ${resumo.erros.length}`);
  process.exitCode = 1;
}
