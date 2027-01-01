-- L'auteur peut modifier le texte de son commentaire, et rien d'autre.
-- Rejouable sans risque.
drop policy if exists change on public.comments;
create policy change on public.comments for update to authenticated
  using (author_id = auth.uid() and public.is_member(group_id))
  with check (author_id = auth.uid() and public.is_member(group_id));
grant update (body) on public.comments to authenticated;
