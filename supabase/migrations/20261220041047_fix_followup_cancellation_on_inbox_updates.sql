-- Correct follow-up cancellation on existing inbox row updates.
create or replace function public.autoreply_cancel_dm_followups_on_inbound()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  -- Existing inbox rows represent already received/sent messages. Read receipts,
  -- delivery status, metadata edits and duplicate upserts are not new replies.
  if TG_OP = 'UPDATE' then
    if new.collection = 'inbox_messages' and old.collection = 'inbox_messages' then
      return new;
    end if;
    if new.collection = 'ai_thread_controls' and old.collection = 'ai_thread_controls'
       and old.data->'paused' = 'true'::jsonb then
      return new;
    end if;
  end if;
  if new.collection='inbox_messages' and new.data->>'direction'='in' then
    update public.autoreply_dm_followups set status='cancelled',lease_id=null,lease_until=null,reason='Customer replied',updated_at=now()
    where workspace_id=new.user_id and sender_id=coalesce(new.data->>'from_ig_id',new.id) and status in ('pending','processing');
  elsif new.collection='inbox_messages' and new.data->>'direction'='out' and new.data->'is_automated' is distinct from 'true'::jsonb then
    update public.autoreply_dm_followups set status='cancelled',lease_id=null,lease_until=null,reason='Human replied',updated_at=now()
    where workspace_id=new.user_id and sender_id=coalesce(new.data->>'from_ig_id',new.id) and status in ('pending','processing');
  elsif new.collection='ai_thread_controls' and new.data->'paused'='true'::jsonb then
    update public.autoreply_dm_followups set status='cancelled',lease_id=null,lease_until=null,reason='AI paused or handed off',updated_at=now()
    where workspace_id=new.user_id and sender_id=new.id and status in ('pending','processing');
  end if;
  return new;
end $$;
