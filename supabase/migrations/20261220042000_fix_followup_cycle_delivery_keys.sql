-- Rotate job identity only for a genuinely newer inbound cycle.
create or replace function public.autoreply_schedule_dm_followup(
  p_workspace_id text,p_automation_id text,p_sender_id text,p_last_inbound_at timestamptz,p_delay_minutes integer
) returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
  if p_delay_minutes not between 5 and 720 or p_last_inbound_at is null then raise exception 'Invalid follow-up schedule'; end if;
  if not exists(
    select 1 from public.autoreply_documents d,
      lateral jsonb_array_elements(coalesce(d.data->'actions','[]'::jsonb)) a
    where d.user_id=p_workspace_id and d.collection='automations' and d.id=p_automation_id
      and d.data->>'status'='active' and a->>'type'='ai_chatbot' and a->'followup_enabled'='true'::jsonb
  ) then return null; end if;
  insert into public.autoreply_dm_followups as existing(workspace_id,automation_id,sender_id,last_inbound_at,due_at,status,lease_id,lease_until,message_id,reason,updated_at)
  values(p_workspace_id,p_automation_id,p_sender_id,p_last_inbound_at,now()+make_interval(mins=>p_delay_minutes),'pending',null,null,null,'',now())
  on conflict(workspace_id,automation_id,sender_id) do update set
    id=gen_random_uuid(),last_inbound_at=excluded.last_inbound_at,due_at=excluded.due_at,status='pending',lease_id=null,lease_until=null,message_id=null,reason='',updated_at=now()
  where excluded.last_inbound_at > existing.last_inbound_at
  returning id into v_id;
  if v_id is null then
    select f.id into v_id from public.autoreply_dm_followups f
    where f.workspace_id=p_workspace_id and f.automation_id=p_automation_id and f.sender_id=p_sender_id;
  end if;
  return v_id;
end $$;
revoke all on function public.autoreply_schedule_dm_followup(text,text,text,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.autoreply_schedule_dm_followup(text,text,text,timestamptz,integer) to service_role;

