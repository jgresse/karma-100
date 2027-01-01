-- Le créateur peut supprimer son groupe : membres, réactions et commentaires suivent.
-- Rejouable sans risque.
drop policy if exists remove on public.groups;
create policy remove on public.groups for delete to authenticated using (owner_id = auth.uid());
grant delete on public.groups to authenticated;
