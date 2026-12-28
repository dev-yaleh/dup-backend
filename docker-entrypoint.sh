#!/bin/sh
set -e

echo "🔄 [D'Up Backend] Executando migrations do MySQL..."
npx knex migrate:latest --knexfile dist/knexfile.js --env production

echo "✅ [D'Up Backend] Migrations concluídas. Iniciando servidor..."
exec node dist/server.js