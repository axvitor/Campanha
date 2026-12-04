# Prazos · Feito por Melanie

Acompanha as campanhas pelo fluxo fixo: copies (5 dias úteis) → criativos (10) → aprovação (3) → publicação (5).
Qualquer pessoa com o link vê; só quem entra com e-mail e senha (e está na lista de editores) pode mudar.

## Rodar no computador

```bash
npm install
npm run dev
```

Sem o arquivo `.env.production`/`.env.local`, os dados ficam só no navegador (modo de teste).

## Banco (Supabase)

1. Crie um projeto em supabase.com.
2. SQL Editor → cole `supabase/schema.sql`, troque `SEU_EMAIL_AQUI` pelo seu e-mail e rode.
3. Authentication → Users → Add user: o mesmo e-mail, com uma senha.
4. Authentication → Sign In / Providers → desligue "Allow new users to sign up".
5. Coloque a URL do projeto e a chave pública (anon) em `.env.production` (veja `.env.example`).
   Essa chave é feita para ficar no site; quem protege os dados são as regras do `schema.sql`.

## Publicação (GitHub Pages)

Cada envio para a branch `main` roda os testes e publica o site (`.github/workflows/pages.yml`).
No repositório: Settings → Pages → Source: **GitHub Actions**.
