-- Trois personnes : Ana et Bob partagent un groupe, Eve est extérieure.
\set ON_ERROR_STOP on
\set ana '00000000-0000-0000-0000-00000000000a'
\set bob '00000000-0000-0000-0000-00000000000b'
\set eve '00000000-0000-0000-0000-00000000000e'
insert into auth.users values (:'ana'), (:'bob'), (:'eve');

create function public.expect(ok boolean, what text) returns void language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok %', what; end $$;
create function public.refused(q text, what text) returns void language plpgsql as $$
declare n bigint;
begin
  begin execute q; get diagnostics n = row_count; exception when others then raise notice 'ok %', what; return; end;
  perform public.expect(n = 0, what);
end $$;
grant execute on function public.expect, public.refused to anon, authenticated;

set role authenticated;
set request.jwt.claim.sub = :'ana';
insert into profiles values (:'ana', 'Ana');
select create_group('Les Warriors') as gid \gset
select invite_code as code from groups \gset
insert into challenges values (:'ana', '2027-01-01', '2027-01-01', 100, 90, 10, :'gid');
insert into series values (:'ana', 's1', '2027-01-01', 25, now()), (:'ana', 's2', '2027-01-01', 30, now());

set request.jwt.claim.sub = :'bob';
insert into profiles values (:'bob', 'Bob');
select expect((select count(*) from series) = 0, 'avant de rejoindre, Bob ne voit aucune série');
select expect(group_board(:'gid') is null, 'avant de rejoindre, pas de tableau du groupe');
select join_group(:'code');
select expect(jsonb_array_length(group_board(:'gid')) = 2, 'après, le tableau liste les deux membres');
select expect(group_board(:'gid') #>> '{0,days,2027-01-01,series,1,reps}' = '30', 'Bob voit les séries d''Ana');
select expect((select count(*) from series) = 0, 'mais la table des séries reste privée');
select expect((select count(*) from challenges) = 0, 'le challenge d''Ana reste privé dans la table');
select refused(format('insert into series values (%L, ''x'', ''2027-01-01'', 100, now())', :'ana'), 'Bob ne peut pas écrire pour Ana');
select refused('update groups set penalty = 0', 'seul le créateur change les règles');
insert into reactions values (:'gid', :'ana', '2027-01-01', :'bob', '💪');
insert into comments (group_id, target_id, date, author_id, body) values (:'gid', :'ana', '2027-01-01', :'bob', 'Bien joué');
select refused(format('insert into comments (group_id, target_id, date, author_id, body) values (%L, %L, ''2027-01-01'', %L, ''faux'')', :'gid', :'bob', :'ana'), 'pas de commentaire au nom d''un autre');
update comments set body = 'Très bien joué';
select expect((select body from comments) = 'Très bien joué', 'l''auteur modifie son commentaire');
select refused('update comments set date = ''2027-01-02''', 'seul le texte est modifiable');
set request.jwt.claim.sub = :'ana';
update comments set body = 'piraté';
delete from comments;
select expect((select body from comments) = 'Très bien joué', 'personne d''autre ne modifie ni ne supprime le commentaire');
set request.jwt.claim.sub = :'bob';
select refused(format('select days_of(%L)', :'ana'), 'la fonction interne n''est pas appelable');

set request.jwt.claim.sub = :'eve';
insert into profiles values (:'eve', 'Eve');
select expect((select count(*) from groups) = 0, 'Eve ne voit aucun groupe');
select expect((select count(*) from profiles) = 1, 'Eve ne voit que son profil');
select expect((select count(*) from comments) + (select count(*) from reactions) = 0, 'ni commentaires ni réactions');
select expect(group_board(:'gid') is null, 'ni le tableau du groupe');
select refused(format('insert into members (group_id, user_id) values (%L, %L)', :'gid', :'eve'), 'on n''entre pas sans code');
select refused(format('insert into reactions values (%L, %L, ''2027-01-01'', %L, ''🔥'')', :'gid', :'ana', :'eve'), 'pas de réaction depuis l''extérieur');
select refused(format('insert into challenges values (%L, ''2027-01-01'', ''2027-01-01'', 100, 90, 10, %L)', :'eve', :'gid'), 'pas de rattachement à un groupe étranger');
select refused('select join_group(''NIMPORTE'')', 'un code inconnu est refusé');

set request.jwt.claim.sub = :'ana';
update groups set penalty = 20;
select expect(my_data() #>> '{challenge,rules,penalty}' = '20', 'les règles du groupe s''appliquent au challenge');
update series set deleted = true where id = 's1';
select expect(my_data() -> 'deleted' = '["s1"]' and jsonb_array_length(my_data() #> '{days,2027-01-01,series}') = 1, 'la suppression est transmise');
delete from members where user_id = :'bob';

set request.jwt.claim.sub = :'bob';
insert into challenges values (:'bob', '2027-01-01', '2027-01-01', 100, 90, 10, null);
select join_group(:'code');
update challenges set group_id = :'gid';
set request.jwt.claim.sub = :'ana';
delete from members where user_id = :'bob';
set request.jwt.claim.sub = :'ana';
update series set knees = true where id = 's2';
select expect(my_data() #>> '{days,2027-01-01,series,0,knees}' = 'true', 'une série sur les genoux est transmise');

set request.jwt.claim.sub = :'bob';
select expect((select group_id is null from challenges), 'une personne retirée peut toujours synchroniser');
select expect((select count(*) from groups) = 0 and group_board(:'gid') is null, 'retiré du groupe, Bob ne voit plus rien');

set request.jwt.claim.sub = :'bob';
select join_group(:'code');
update challenges set group_id = :'gid';
select refused('delete from groups', 'un membre ne peut pas supprimer le groupe');
set request.jwt.claim.sub = :'ana';
delete from groups;
set request.jwt.claim.sub = :'bob';
select expect((select count(*) from groups) + (select count(*) from members) + (select count(*) from comments) = 0, 'le créateur supprime le groupe et son contenu');
select expect((select group_id is null from challenges), 'les challenges des membres restent, sans le groupe');

reset role;
set role anon;
select refused('select * from profiles', 'un visiteur ne lit rien');
select refused('select create_group(''x'')', 'un visiteur ne crée rien');
