-- =====================================================================
-- Kairos CRM — modifiche al database APPLICATE il 28/11/2026 (via connettore Supabase)
-- Questo file e' lo storico: NON va rilanciato.
-- =====================================================================

-- 1) team_positions: tolti 9 doppioni (vince la riga piu' recente) + vincolo unico.
--    Il codice salva la gamba con upsert ?on_conflict=upline_id,member_id: senza il vincolo darebbe errore.
delete from team_positions a
using team_positions b
where a.upline_id = b.upline_id and a.member_id = b.member_id
  and (a.created_at, a.id) < (b.created_at, b.id);
alter table team_positions
  add constraint team_positions_upline_member_unique unique (upline_id, member_id);

-- 2) Visibilita' downline = sponsor (upline_id) + albero (positioned_under), catene mescolate.
--    PRIMA la policy sui prospect seguiva SOLO gli sponsor: chi stava nell'albero di un upline per
--    spillover era nel suo team nel CRM ma i suoi prospect gli erano nascosti (Chirine: 431 su 603).
create or replace function public.downline_di(p_viewer uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  with recursive sotto(id) as (
    select p.id from profiles p where p.upline_id = p_viewer or p.positioned_under = p_viewer
    union
    select p.id from profiles p join sotto s on p.upline_id = s.id or p.positioned_under = s.id
  )
  select id from sotto where id is distinct from p_viewer;
$$;
revoke all on function public.downline_di(uuid) from public;
grant execute on function public.downline_di(uuid) to authenticated;

drop policy if exists "upline vede prospect downline" on prospects;
create policy "upline vede prospect downline" on prospects
  for select using (user_id in (select public.downline_di(auth.uid())));

-- 3) Lista Nomi: sponsor e upline vedono/modificano/eliminano (inserire: solo il proprietario).
create policy "upline vede lista nomi downline" on lista_nomi
  for select using (user_id in (select public.downline_di(auth.uid())));
create policy "upline modifica lista nomi downline" on lista_nomi
  for update using (user_id in (select public.downline_di(auth.uid())))
  with check (user_id in (select public.downline_di(auth.uid())));
create policy "upline elimina lista nomi downline" on lista_nomi
  for delete using (user_id in (select public.downline_di(auth.uid())));

-- 4) Dati: Salvatore Pecoraro (orfano) agganciato a Luigi Frascella come sponsor e nodo.
