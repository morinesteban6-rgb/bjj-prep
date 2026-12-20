#!/usr/bin/env bash
# Teste schema.sql, social.sql et payments.sql sur un Postgres local (pas sur Supabase).
# Usage : PGHOST=/tmp PGPORT=5499 PGUSER=postgres bash supabase/test/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -q -X -v ON_ERROR_STOP=1"
for db in bjj_t1 bjj_t2 bjj_t3 bjj_t4 bjj_t5; do
  psql -q -X -c "drop database if exists $db" -c "create database $db" >/dev/null
  $P -d $db -f test/00-faux-supabase.sql >/dev/null
  $P -d $db -f schema.sql >/dev/null 2>&1
  $P -d $db -f social.sql >/dev/null 2>&1
  $P -d $db -f social.sql >/dev/null 2>&1 # relancer ne casse rien
  $P -d $db -f payments.sql >/dev/null
  $P -d $db -f payments.sql >/dev/null 2>&1 # relancer ne casse rien
done
$P -d bjj_t1 -t -A -f test/demandes-amis.sql | grep -v '^0000' | tr '\n' ' '; echo
$P -d bjj_t2 -c "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000a','lea_bjj','OSS-AAAAAA'); select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000b','tom92','OSS-BBBBBB');" >/dev/null
$P -d bjj_t2 -t -A -f test/fil-oss-defis.sql 2>&1 | grep -v '^0000' | tr '\n' ' '; echo
$P -d bjj_t3 -c "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000a','lea_bjj','OSS-AAAAAA'); select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000b','tom92','OSS-BBBBBB');" >/dev/null
$P -d bjj_t3 -t -A -f test/visibilite.sql 2>&1 | grep -v '^0000' | sed 's/^.*NOTICE:  //' | tr '\n' ' '; echo
$P -d bjj_t3 -t -A -f test/suppression.sql 2>&1 | grep -v '^0000' | sed 's/^.*NOTICE:  //' | tr '\n' ' '; echo
$P -d bjj_t4 -c "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000a','lea_bjj','OSS-AAAAAA'); select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000b','tom92','OSS-BBBBBB');" >/dev/null
$P -d bjj_t4 -t -A -f test/photos.sql 2>&1 | grep -v "^0000" | sed "s/^.*NOTICE:  //" | tr "\n" " "; echo
$P -d bjj_t5 -c "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000a','lea_bjj','OSS-AAAAAA'); select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false); insert into public.profiles (user_id, pseudo, friend_code) values ('00000000-0000-0000-0000-00000000000b','tom92','OSS-BBBBBB');" >/dev/null
$P -d bjj_t5 -t -A -f test/reactions-commentaires.sql 2>&1 | grep -v "^0000" | sed "s/^.*NOTICE:  //" | tr "\n" " "; echo
$P -d bjj_t1 -t -A -f test/achats.sql 2>&1 | grep -v '^0000' | sed 's/^.*NOTICE:  //' | tr '\n' ' '; echo
