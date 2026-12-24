#!/usr/bin/env bash
# Создаёт временного «владельца» и гостей, гоняет проверки, всё удаляет.
# Нужны: supabase CLI (вошли через `supabase login`), файл .env, проект привязан.
set -euo pipefail
cd "$(dirname "$0")/.."
REF="${SUPABASE_PROJECT_REF:-lcxreehsjvwyitywdady}"
set -a; . ./.env; set +a
export TEST_PASSWORD="Test-$(openssl rand -hex 8)"
export TEST_OWNER_EMAIL="wl-test-owner-$(date +%s)@example.com"
q() { supabase db query --remote="$REF" --yes "$1" >/dev/null; }
cleanup() { q "delete from auth.users where email like 'wl-test-%@example.com'" || true; echo "test users removed"; }
trap cleanup EXIT

curl -s -X POST "$VITE_SUPABASE_URL/auth/v1/signup" -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_OWNER_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" >/dev/null
q "insert into public.owner (user_id) select id from auth.users where email = '$TEST_OWNER_EMAIL'"
node scripts/verify-security.mjs
