#!/bin/sh
# Teste le schéma sur une base Postgres jetable. Nécessite psql et un serveur local (PG* standards).
set -e
cd "$(dirname "$0")"
db=karma_rls_test
dropdb --if-exists $db
createdb $db
for f in stub.sql ../migrations/*.sql rls.sql; do psql -q -v ON_ERROR_STOP=1 -d $db -f "$f" >/dev/null; done
dropdb $db
psql -q -d postgres -c 'drop role anon; drop role authenticated'
echo "Règles d'accès : OK"
