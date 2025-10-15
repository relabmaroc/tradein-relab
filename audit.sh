set -e

# 0) Prépare
rm -f audit_bundle.zip || true
mkdir -p .audit && rm -rf .audit/*

# 1) Arborescence (sans dossiers lourds)
if command -v tree >/dev/null 2>&1; then
  tree -a -I "node_modules|.git|.cache|.next|dist|build|coverage|out" > .audit/structure.txt
else
  npx tree-cli -a -I "node_modules|.git|.cache|.next|dist|build|coverage|out" > .audit/structure.txt || true
fi

# 2) Routes backend (Express/Hono/Fastify/TRPC/etc.)
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "app\.(get|post|put|patch|delete)|router\.|route\(|trpc\.|createRouter|Hono|Elysia|Fastify|new Router\(" ./ > .audit/routes-backend.txt || true

# 3) Appels API côté front
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "fetch\(|axios|useQuery|swr|trpc\." ./ > .audit/appels-front.txt || true

# 4) Points sensibles / dette technique
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "TODO|FIXME|HACK|@ts-ignore|\bany\b|console\.log\(" ./ > .audit/dette-technique.txt || true

# 5) Dépendances & scripts
cp package.json .audit/package.json || true
jq '{name, version, scripts, dependencies, devDependencies, engines}' package.json > .audit/deps-scripts.json 2>/dev/null || true
npm ls --all --json > .audit/npm-tree.json 2>/dev/null || true
npm audit --json > .audit/npm-audit.json 2>/dev/null || true

# 6) Configs principales si présentes
for f in .replit replit.nix Procfile vite.config.* next.config.* tsconfig.json tailwind.config.* eslint.* .eslintrc* postcss.config.*; do
  [ -e "$f" ] && cp -r "$f" .audit/ 2>/dev/null || true
done

# 7) Envs: exemple + variables requises
[ -e ".env.example" ] && cp .env.example .audit/.env.example
# Cherche les variables utilisées dans le code
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "process\.env\.[A-Z0-9_]+|import\.meta\.env\.[A-Z0-9_]+" ./ \
 | sed -E 's/.*(process\.env\.|import\.meta\.env\.)([A-Z0-9_]+).*/\2/g' | sort -u > .audit/env-vars-detectees.txt || true

# 8) DB & sécurité
for f in prisma/schema.prisma drizzle.config.* src/db/* database/* migrations/*; do
  [ -e "$f" ] && cp -r --parents "$f" .audit/ 2>/dev/null || true
done
for f in supabase/config.* supabase/seed.* supabase/policies.* policy.sql; do
  [ -e "$f" ] && cp -r --parents "$f" .audit/ 2>/dev/null || true
done

# 9) Webhooks / cron / queues
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "webhook|cron|bull|bullmq|queue|agenda|cron\.schedule" ./ > .audit/async-webhooks.txt || true

# 10) Tests & CI
for f in jest.config.* vitest.config.* playwright.config.* .github/workflows/*; do
  [ -e "$f" ] && cp -r --parents "$f" .audit/ 2>/dev/null || true
done
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "describe\(|it\(|test\(" ./ > .audit/tests-index.txt 2>/dev/null || true

# 11) Front routes
grep -RIn --include='*.{ts,tsx,js,jsx}' -E "createBrowserRouter|createRoutesFromElements|<Route|next/link|next/navigation|useRouter\(|router\.push\(" ./ > .audit/routes-front.txt || true

# 12) Récap démarrage
echo "---- START/BUILD SCRIPTS ----" > .audit/start-build.txt
jq -r '.scripts // {}' package.json 2>/dev/null >> .audit/start-build.txt || true

# 13) Archive
cd .audit && zip -r ../audit_bundle.zip . >/dev/null 2>&1 && cd ..
echo "✅ Fini. Envoie-moi le fichier: audit_bundle.zip"
