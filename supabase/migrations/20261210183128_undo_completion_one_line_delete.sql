-- F04 H-01: undo_completion rewritten with its `delete from` on one line, so
-- db:check-migrations sees it and the owner's approval is explicit. Same
-- behavior as 20261210180000_game_detail.sql (forward only: the old file stays).
-- destructive-approved: desfazer Zerei apaga só a última zerada

-- R21: Desfazer Zerei removes the latest completion of the game (runtime, one
-- row, by the owner) and goes back to the status before Zerei.
create or replace function public.undo_completion(p_game_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status text;
  v_previous text;
begin
  select g.backlog_status, g.pre_completion_status
    into v_status, v_previous
    from public.games g
   where g.id = p_game_id
     for update;
  if not found then
    raise exception 'game not found' using errcode = 'P0002';
  end if;
  if v_status is distinct from 'ZERADO' then
    raise exception 'not completed' using errcode = 'P0001';
  end if;

  delete from public.game_completions c
   where c.id = (
     select latest.id
       from public.game_completions latest
      where latest.game_id = p_game_id
      order by latest.created_at desc, latest.id desc
      limit 1
   );

  update public.games
     set backlog_status = nullif(v_previous, 'FORA'),
         pre_completion_status = null,
         updated_at = now()
   where id = p_game_id;
end;
$$;

revoke all on function public.undo_completion(uuid) from public, anon;
grant execute on function public.undo_completion(uuid) to authenticated;
