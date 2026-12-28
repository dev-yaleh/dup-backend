# D'Up — E-Commerce Backend API

![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?style=flat&logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x%2F5.x-000000?style=flat&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat&logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat&logo=docker&logoColor=white)
![Zod](https://img.shields.io/badge/Validation-Zod-3E67B1?style=flat&logo=zod&logoColor=white)
![Swagger](https://img.shields.io/badge/Docs-Swagger%20UI-85EA2D?style=flat&logo=swagger&logoColor=black)

API RESTful modular do **D'Up**, um e-commerce focado na cultura **Streetwear, Hip-Hop Chic & Silent Luxury**. Construída com foco em separação de responsabilidades, controle de acesso estrito baseado em papéis (**RBAC**), validação de payloads com **Zod**, upload múltiplo de imagens com **Multer** e ambiente conteinerizado via **Docker**.

---

## Sumário

- [Stack Tecnológica](#-stack-tecnológica)
- [Arquitetura do Projeto](#-arquitetura-do-projeto)
- [Controle de Acesso (RBAC)](#-controle-de-acesso-rbac)
- [Modelagem de Dados (MySQL)](#-modelagem-de-dados-mysql)
- [Pré-requisitos](#-pré-requisitos)
- [Como Rodar Localmente](#-como-rodar-localmente)
- [Documentação da API (Swagger & Insomnia)](#-documentação-da-api-swagger--insomnia)
- [Principais Endpoints](#-principais-endpoints)
- [Segurança & Boas Práticas](#-segurança--boas-práticas)
- [Roadmap / Próximas Evoluções](#-roadmap--próximas-evoluções)

---

## Stack Tecnológica

| Camada | Tecnologia | Uso |
| :--- | :--- | :--- |
| **Runtime & Linguagem** | Node.js + TypeScript | Tipagem estática e execução via `tsx watch` em dev |
| **Framework HTTP** | Express | Roteamento REST, middlewares e arquivos estáticos |
| **Banco de Dados** | MySQL 8.0 (`mysql2`) | Persistência relacional com suporte a variantes/SKUs |
| **Infraestrutura Local** | Docker & Docker Compose | Provisionamento isolado do MySQL |
| **Autenticação** | JWT + `bcrypt` | Tokens stateless e hash seguro de senhas |
| **Validação** | Zod | Validação de payloads e parâmetros de entrada |
| **Upload de Arquivos** | Multer | Upload múltiplo de fotos (até 10 imagens/produto, 5MB cada) |
| **Documentação** | Swagger UI (`swagger.json`) | Interface interativa e importação para Insomnia |

---

## Arquitetura do Projeto

O projeto adota uma arquitetura **modular orientada a domínio (*feature-based*)**, facilitando manutenção, escalabilidade e futura cobertura de testes com Jest:

```text
dup-backend/
├── database/
│   └── schema.sql              # DDL completo do banco dup_ecommerce
├── src/
│   ├── modules/                # Módulos isolados por domínio
│   │   ├── auth/               # Login (USER/ADMIN), registro, Google OAuth e verificação de e-mail
│   │   ├── categories/         # CRUD de categorias
│   │   ├── products/           # CRUD de produtos, descontos, visibilidade e upload múltiplo
│   │   └── orders/             # Criação de pedidos, baixa de estoque e gestão de status
│   ├── shared/
│   │   ├── config/             # Conexão MySQL, Multer e variáveis de ambiente
│   │   ├── docs/
│   │   │   └── swagger.json    # Especificação OpenAPI 3.0
│   │   └── middlewares/        # ensureAuth, ensureAdmin, ensureUser e errorHandler global
│   ├── app.ts                  # Configuração do Express, CORS, Swagger e rotas
│   ├── routes.ts               # Agregador central de rotas
│   └── server.ts               # Entrypoint da aplicação
├── uploads/                    # Armazenamento local de imagens em desenvolvimento
├── docker-compose.yml          # Container MySQL 8.0
├── .env.example                # Modelo de variáveis de ambiente
├── package.json
└── tsconfig.json
```

---

## Controle de Acesso (RBAC)

A API impõe isolamento estrito entre **Administradores (`ADMIN`)** e **Clientes (`USER`)**, tanto nas rotas de login quanto via middlewares de autorização:

| Ação / Recurso | Público | Cliente (`USER`) | Admin (`ADMIN`) |
| :--- | :---: | :---: | :---: |
| Listar categorias e produtos visíveis | Sim | Sim | Sim |
| Login Cliente (`/api/auth/login` ou Google) | Sim | Sim | — |
| Login Admin (`/api/auth/admin/login`) | — | — | Sim |
| Criar, editar ou excluir **Categorias** | Não (`401`) | Não (`403`) | Sim |
| Criar, editar ou excluir **Produtos / Fotos** | Não (`401`) | Não (`403`) | Sim |
| Criar pedido e efetuar pagamento | Não (`401`) | Sim | Não (`403`) |
| Visualizar todos os pedidos e atualizar status | Não (`401`) | Não (`403`) | Sim |

---

## Modelagem de Dados (MySQL)

O schema (`database/schema.sql`) é composto por 6 tabelas relacionais:

- **`users`**: contas de clientes e administradores (`role: 'USER' | 'ADMIN'`), suporte a `google_id` e verificação de e-mail (`verification_token` / `verification_expires_at`).
- **`categories`**: categorias de produtos com `slug` único.
- **`products`**: dados principais do catálogo, `price`, `discount_percent`, `images` (JSON), `colors`, `sizes` e flag `is_visible`.
- **`product_variants`**: controle granular de estoque por **SKU (cor + tamanho)**.
- **`orders`**: registro de pedidos, método de pagamento (`PIX`, `CARTAO_CREDITO`, `CARTAO_DEBITO`), endereço de entrega (JSON), `pix_code`, `tracking_code` e status do fluxo logístico.
- **`order_items`**: itens vinculados ao pedido, produto e variante com snapshot do `unit_price`.

---

## Pré-requisitos

- **Node.js** `>= 20.x` (recomendado `22.x`)
- **Docker** e **Docker Compose** ativos (ex.: Docker Desktop)
- **Git**

---

## Como Rodar Localmente

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente

Copie o `.env.example` para `.env` na raiz de `dup-backend/` e ajuste se necessário:

```env
PORT=3333
FRONTEND_URL=http://localhost:5173

DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=dup_user
DB_PASSWORD=dup_password
DB_NAME=dup_ecommerce

JWT_SECRET=troque_esta_chave_secreta
JWT_EXPIRES_IN=1d
```

> **Nota:** o `docker-compose.yml` expõe o MySQL na porta **`3307`** do host (mapeada para `3306` no container) para evitar conflito com instalações locais do MySQL no Windows.

### 3. Subir o banco de dados com Docker

```bash
docker compose up -d
```

Verifique se o container `dup-mysql` está ativo:

```bash
docker ps
```

### 4. Criar as tabelas no MySQL

Importe o `database/schema.sql`:

```bash
# Git Bash / Linux / macOS
docker exec -i dup-mysql mysql -u dup_user -pdup_password dup_ecommerce < database/schema.sql

# PowerShell
Get-Content database/schema.sql | docker exec -i dup-mysql mysql -u dup_user -pdup_password dup_ecommerce
```

### 5. Criar o primeiro usuário Administrador (`ADMIN`)

Não há credenciais de administrador chumbadas no código. Para testar o login administrativo localmente, gere um script SQL com hash `bcrypt` e importe no MySQL:

```bash
node -e "const fs=require('fs'), b=require('bcrypt'); fs.writeFileSync('seed-admin.sql', \"INSERT INTO users (name, email, password_hash, role, email_verified) VALUES ('Admin DUp', 'admin@dup.com', '\" + b.hashSync('Dup1302@dmin', 10) + \"', 'ADMIN', TRUE) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'ADMIN', email_verified = TRUE;\n\");"

docker exec -i dup-mysql mysql -u dup_user -pdup_password dup_ecommerce < seed-admin.sql
rm seed-admin.sql
```

### 6. Iniciar a API em modo desenvolvimento

```bash
npm run dev
```

A API estará disponível em: **`http://localhost:3333`**

---

## Documentação da API (Swagger & Insomnia)

- **Swagger UI:** acesse `http://localhost:3333/api/docs` no navegador.
- **Insomnia / Postman:** importe o arquivo `src/shared/docs/swagger.json` para carregar todas as rotas automaticamente.

**Autenticação no Swagger:**
1. Execute `POST /api/auth/admin/login` (ou `/api/auth/login` para cliente).
2. Copie o valor do campo `token` retornado.
3. Clique em **Authorize** no topo do Swagger e cole o token.

---

## Principais Endpoints

### Autenticação (`/api/auth`)
- `POST /api/auth/register` — Cadastro de cliente com envio de token de verificação
- `POST /api/auth/login` — Login exclusivo de cliente (`USER`)
- `POST /api/auth/admin/login` — Login exclusivo de administrador (`ADMIN`)
- `POST /api/auth/google` — Autenticação via conta Google
- `GET /api/auth/verify-email` — Confirmação de e-mail via token

### Categorias (`/api/categories`)
- `GET /api/categories` — Listagem pública
- `POST /api/categories` — Criação (`ADMIN`)
- `PUT /api/categories/:id` — Atualização (`ADMIN`)
- `DELETE /api/categories/:id` — Exclusão (`ADMIN`)

### Produtos (`/api/products`)
- `GET /api/products` — Listagem do catálogo público
- `GET /api/products/:id` — Detalhes do produto
- `POST /api/products` — Cadastro com `multipart/form-data` e até 10 fotos (`ADMIN`)
- `PUT /api/products/:id` — Edição mantendo fotos existentes + novas (`ADMIN`)
- `DELETE /api/products/:id` — Remoção (`ADMIN`)

### Pedidos (`/api/orders`)
- `POST /api/orders` — Criação de pedido com cálculo de desconto e baixa de estoque (`USER`)
- `GET /api/orders/me` — Histórico de pedidos do cliente autenticado (`USER`)
- `GET /api/orders` — Listagem global de pedidos (`ADMIN`)
- `PATCH /api/orders/:id/status` — Atualização de status e código de rastreio (`ADMIN`)

---

## Segurança & Boas Práticas

- **Hash de senhas:** `bcrypt` com salt rounds configurados.
- **Validação de entrada:** Schemas `Zod` bloqueando dados malformados antes da camada de negócio.
- **Upload restrito:** Filtro de MIME types (`JPG`, `PNG`, `WEBP`) e limite de `5MB` por arquivo.
- **CORS restrito:** Origem autorizada configurada via `FRONTEND_URL`.
- **Variáveis sensíveis:** `.env` ignorado no Git; apenas `.env.example` é versionado.

---

## Roadmap / Próximas Evoluções

- [ ] **Testes automatizados (Jest):** testes unitários e de integração para cálculo de desconto, baixa atômica de estoque e bloqueios RBAC (`403 Forbidden`).
- [ ] **Storage em nuvem:** migrar uploads locais (`/uploads`) para AWS S3, Cloudflare R2 ou Cloudinary + geração de thumbnails WebP (`sharp`).
- [ ] **Gateway de pagamento real:** integração com Stripe/Mercado Pago e **Webhook** para confirmação automática de Pix e cartão.
- [ ] **Hardening de segurança:** cookies `HttpOnly` + `Secure` + `SameSite=Strict`, `helmet` e `express-rate-limit` nas rotas de autenticação.
- [ ] **Seed oficial:** script TypeScript (`npm run seed`) lendo credenciais do `.env`.