# Gradus

Sistema web (PWA, mobile-first) para registrar treinos de musculação e acompanhar a progressão de carga.

**Desenvolvedores:** Brenda Paiva e Guilherme Araújo

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end e back-end | [Next.js 16](https://nextjs.org) (App Router, Server Actions, Cache Components) + TypeScript |
| Estilo | Tailwind CSS 4 + componentes próprios no padrão shadcn/ui (`src/components/ui`) |
| Banco e autenticação | [Supabase](https://supabase.com) (PostgreSQL + Auth + Row Level Security) |
| Validação | Zod |
| Ícones | lucide-react |
| PWA | Manifest do Next.js + service worker próprio (`public/sw.js`) |
| Hospedagem | Vercel |

## Como rodar localmente

### 1. Pré-requisitos

- Node.js 20.9 ou mais recente
- Um projeto criado em [supabase.com](https://supabase.com) (o plano gratuito serve)

### 2. Instalar as dependências

```bash
npm install
```

### 3. Configurar as variáveis de ambiente

```bash
cp .env.example .env.local
```

Preencha `.env.local` com os dados de **Supabase > Project Settings > API**:

- `NEXT_PUBLIC_SUPABASE_URL`: a URL do projeto
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: a *publishable key* (a chave `anon` antiga também funciona)

### 4. Criar as tabelas no Supabase

Escolha **uma** das opções:

**a) Pelo painel (mais simples):** no Supabase, abra o **SQL Editor** e rode, nesta ordem:

1. `supabase/migrations/20261217000000_schema_inicial.sql`
2. `supabase/migrations/20261218000000_catalogo_somente_admin.sql`
3. `supabase/migrations/20261219000000_historico.sql`
4. `supabase/migrations/20261220000000_progressao.sql`
5. `supabase/migrations/20261221000000_revisao.sql` (regras de segurança da revisão geral)
6. `supabase/migrations/20261222000000_imagens_catalogo.sql` (fotos de exercícios e máquinas: colunas `image_path` e bucket `catalogo` no Storage)
7. `supabase/migrations/20261223000000_meta_peso.sql` (meta de peso corporal)
8. `supabase/migrations/20261224000000_meta_peso_prazo.sql` (prazo da meta de peso)
9. `supabase/migrations/20261225000000_novos_exercicios.sql` (novos exercícios de glúteos e panturrilha)
10. `supabase/migrations/20261226000000_exercicios_quadriceps.sql` (novos exercícios de quadríceps)
11. `supabase/migrations/20261227000000_exercicios_posterior.sql` (novos exercícios de posterior de coxa)
12. `supabase/migrations/20261228000000_exercicios_peito_costas_ombros.sql` (novos exercícios de peito, costas e ombros)
13. `supabase/migrations/20261229000000_exercicios_biceps.sql` (novos exercícios de bíceps)
14. `supabase/seed.sql` (catálogo inicial de exercícios)

> Sempre que surgir um arquivo novo em `supabase/migrations/`, rode-o no SQL Editor, na ordem do nome (data).

**b) Pela CLI do Supabase:**

```bash
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase db push
```

Depois rode o `supabase/seed.sql` pelo SQL Editor.

**Ilustrações dos exercícios:** as imagens ficam em `supabase/fotos-catalogo/` (o arquivo `exercicios.json` liga cada imagem ao nome do exercício). Depois do seed, com uma conta **admin** criada, envie-as com:

```bash
node --env-file=.env.local scripts/importar-fotos-catalogo.mjs
```

O script pede o e-mail e a senha do admin e usa só a chave pública (o RLS decide o que pode ser enviado). Exercícios que já têm foto são pulados; use `--substituir` para trocar todas.

### 5. Configurar a autenticação no Supabase

Em **Authentication > URL Configuration**:

- **Site URL:** `http://localhost:3000` (em produção, a URL da Vercel)
- **Redirect URLs:** adicione `http://localhost:3000/**` e, depois, `https://SEU-APP.vercel.app/**`

> Para testar mais rápido, dá para desligar a confirmação de e-mail em **Authentication > Sign In / Providers > Email > Confirm email**.

### 6. Rodar

```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). Para testar no celular, use o IP do computador na mesma rede Wi-Fi (por exemplo, `http://192.168.0.10:3000`).

### Área administrativa (F14)

Administradores veem o atalho **Área administrativa** na tela **Perfil** (ou acessam `/admin`). Lá é possível cadastrar, editar e excluir **exercícios** e **máquinas** do catálogo usado por todos os usuários.

- Usuários comuns que tentam abrir `/admin` são redirecionados para o início, e o banco (RLS) recusa qualquer alteração no catálogo feita por eles.
- Excluir um exercício que já foi usado em treinos não apaga o histórico: ele é **arquivado** (some do catálogo, continua no histórico) e pode ser reativado.
- Excluir uma máquina mantém os exercícios ligados a ela, apenas sem máquina.

### Tornar um usuário administrador

Por segurança, o próprio usuário não consegue alterar o seu papel. Rode no SQL Editor:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'seu@email.com');
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Roda o build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera os tipos de rota do Next.js e checa o TypeScript |

## Estrutura de pastas

```
src/
  app/
    (auth)/          login, cadastro e Server Actions de autenticação
    (app)/           área logada: início, treinos, evolução, perfil (com menu inferior)
    auth/confirm/    destino do link de confirmação de e-mail
    offline/         página exibida sem conexão (PWA)
    manifest.ts      manifesto do PWA
    globals.css      tema: cores e fontes da identidade visual
  components/        componentes compartilhados (ui/ = botões, inputs, cards)
  lib/
    supabase/        clientes do Supabase (navegador, servidor e proxy)
    data/            consultas ao banco usadas pelas páginas (ex.: workouts.ts)
    auth.ts          getCurrentUser() e requireAdmin()
  types/
    database.ts      tipos das tabelas do banco (formato do Supabase)
  proxy.ts           renova a sessão e protege as rotas (antigo "middleware")
supabase/
  migrations/        esquema do banco com RLS
  seed.sql           catálogo inicial (grupos musculares, máquinas, exercícios)
public/
  sw.js              service worker
  icons/             ícones do app
```

## Banco de dados

| Tabela | Funcionalidade |
|---|---|
| `profiles` | Perfil e papel do usuário (F01, F09) |
| `muscle_groups`, `machines`, `exercises` | Catálogo geral, gerenciado pela administração (F14) |
| `workouts`, `workout_exercises` | Treinos montados pelo usuário (F02) |
| `workout_sessions`, `session_sets` | Sessões e séries registradas (F04, F05, F06) |
| `session_summaries`, `exercise_history` (views) | Totais do histórico por sessão e por exercício (F05) |
| `exercise_session_stats` (view) | Carga máxima, volume e 1RM estimado de cada exercício por sessão (F06) |
| `last_exercise_performance` (view) | Última execução de cada exercício (F11) |
| `cardio_sessions`, `cardio_intervals` | Cardio e variações de intensidade (F12) |
| `body_weights` | Peso corporal (F13) |

Todas as tabelas têm **Row Level Security**: cada usuário só acessa os próprios dados. O catálogo é editável apenas por administradores (a F03, de exercícios personalizados, foi descartada). Cargas e pesos são gravados sempre em kg.

### Registro de séries sem internet

Na tela da sessão (`src/app/(app)/sessoes/[id]/session-logger.tsx`), cada série aparece na hora e entra numa fila guardada no aparelho (`localStorage`). A fila é enviada ao servidor em seguida. Se a conexão cair, ela é reenviada quando a internet voltar, mesmo que a página seja recarregada. O id da série é gerado no aparelho, então reenviar a mesma série não cria uma duplicada. O treino só pode ser finalizado depois que a fila estiver vazia.

### Tipos do banco

`src/types/database.ts` descreve as tabelas para o TypeScript. Sempre que mudar o banco (nova migration), regenere a partir do projeto no Supabase:

```bash
npx supabase login
```

```bash
npx supabase gen types typescript --project-id SEU_PROJECT_REF > src/types/database.ts
```

## Observações sobre o Next.js 16

Esta versão traz mudanças importantes. A documentação da versão instalada fica em `node_modules/next/dist/docs/`.

- `middleware.ts` passou a se chamar **`proxy.ts`**.
- Com **Cache Components** ligado, todo componente que lê cookies (por exemplo, `getCurrentUser()`) precisa ficar dentro de um `<Suspense>`. Veja `src/app/(app)/perfil/page.tsx` como exemplo.
- Em páginas com parâmetros (`/treinos/[id]`), não faça `await params` direto na página: passe `params` para um componente dentro do `<Suspense>`. Veja `src/app/(app)/treinos/[id]/page.tsx`.
- Depois de alterar dados numa Server Action, chame `revalidatePath("/(app)", "layout")`. Com o tipo `"layout"`, o caminho precisa incluir o grupo de rotas `(app)`.

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Adicione as variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Adicione a URL da Vercel nas *Redirect URLs* do Supabase (passo 5).

As funções do servidor rodam em São Paulo (`gru1`, definido em `vercel.json`), a mesma região do banco no Supabase: cada consulta fica a poucos milissegundos. Se o Supabase mudar de região, ajuste esse arquivo.
