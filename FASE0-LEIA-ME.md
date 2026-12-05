# Zandell — Fase 0: corrigir as listas vazias e preparar o seed

## O diagnóstico

A tela de agendamento (`src/app/page.tsx`) abre com as listas de serviços e
profissionais vazias por dois motivos possíveis, e o código antigo não deixava
distinguir qual era:

1. **RLS sem política de leitura para anon** — com o Row Level Security ativado
   e sem política `SELECT` para a chave anon, o Supabase devolve "sem linhas"
   em vez de um erro visível. Era o cenário mais provável.
2. **Falta de dados** — se as tabelas estavam vazias ou sem o salão, também
   não havia nada para listar.

O problema era agravado pelo código: as consultas desestruturavam só o `data`
e ignoravam o `error`. Qualquer falha virava lista vazia, em silêncio.

### O que mudou no código

- `src/app/page.tsx` agora captura o `error` de cada consulta (`saloes`,
  `servicos`, `profissionais`), registra com `console.error` e exibe uma
  mensagem vermelha na tela, distinguindo:
  - **"Erro de acesso ao Supabase…"** — RLS, permissão ou tabela/coluna
    inexistente (vem com a mensagem e o código do erro);
  - **"Nenhum salão/serviço/profissional encontrado — sem dados…"** — a
    consulta funcionou, mas a tabela está vazia (falta rodar o seed);
  - **"Falha ao conectar ao Supabase…"** — `.env.local` errado ou projeto fora.
- Há um indicador de **"Carregando serviços e profissionais…"** e um botão
  **"Tentar novamente"** na mensagem de erro.
- Fluxo, tabelas, colunas e upsells não mudaram: FORM → UPSELL → CONFIRMADO,
  com os mesmos upsells (Kit Manutenção/Finalizador e Hidratação/Finalização
  Express). Nenhum campo novo de banco foi inventado.
- `src/lib/supabase.ts` não foi alterado: continua usando a chave **anon**
  pública. Não use a `service_role` no navegador e não compartilhe chaves
  secretas.

## Passo a passo

### 1. Rodar o SQL no Supabase

1. Abra o projeto no Supabase → **SQL Editor** → **New query**.
2. Copie o conteúdo de `supabase/fase0-rls-e-seed.sql` e cole na query.
3. Clique em **Run**.
4. Confira o resultado da verificação no final do script. Esperado:
   - `saloes` = 1 (Stephanie Cabelos), `servicos` = 3, `profissionais` = 2,
     `agendamentos` e `logs_whatsapp` = 0 antes do primeiro teste.
5. Pode rodar o script mais de uma vez: ele é idempotente, não duplica o
   seed nem apaga dados existentes.

> O SQL Editor ignora o RLS, então as contagens confirmam os **dados**, não
> as políticas. O teste do RLS é o passo 3, na tela.

### 2. Configurar o `.env.local` (só variáveis públicas)

Na raiz do projeto, crie um arquivo `.env.local` com **apenas** estas duas
linhas (valores no painel do Supabase → Settings → API; são as chaves
públicas, não a secreta):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
```

Nunca coloque a `service_role` (chave secreta) no `.env.local` do front-end
nem a envie por mensagem. O `.env.local` não vai no zip nem no Git.

### 3. Testar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000. Esperado:

- Os selects mostram **Corte Exemplo, Escova Exemplo e Hidratação Exemplo**
  e **Profissional Exemplo 1 e 2**.
- Complete um agendamento de teste: ele deve salvar em `agendamentos`,
  mostrar a tela de confirmação e o link do WhatsApp (modo simulado).
- Se aparecer a mensagem vermelha, leia o erro nela (ou no console do
  navegador, F12): ele diz se é RLS ou falta de dados.

## O que Daniel precisa enviar depois

O seed desta fase é **de exemplo**: serviços, profissionais e preços foram
inventados só para testar a tela e estão marcados com "Exemplo" no banco.

Para trocar pelo real, Daniel precisa enviar a lista da Stephanie Cabelos:

- serviços reais com preço de cada um (e o setor, se houver);
- profissionais reais com a comissão de cada um (40%–60% no protótipo);
- confirmar se o nome do salão é mesmo "Stephanie Cabelos".

Com essa lista, os registros de exemplo são apagados/ajustados e os reais
cadastrados — sem precisar mudar o código da tela.

## Arquivos desta fase

- `src/app/page.tsx` — erro real visível, loading e "Tentar novamente".
- `supabase/fase0-rls-e-seed.sql` — tabelas, RLS/políticas anon, seed de
  exemplo e consultas de verificação.
- `FASE0-LEIA-ME.md` — este arquivo.
