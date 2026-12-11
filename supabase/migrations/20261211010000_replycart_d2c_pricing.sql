-- ReplyCart Indian D2C pricing & plan positioning update
-- Keeps internal plan slugs ('free', 'starter', 'pro', 'business') intact for backend compatibility.

insert into public.autoreply_plans (
  id,
  name,
  price_inr,
  total_messages,
  ai_replies,
  instagram_accounts,
  automations_limit,
  billing_days,
  is_active,
  sort_order
) values
  ('free', 'Free Trial', 0, 1500, 1500, 1, 5, 30, true, 0),
  ('starter', 'Growth', 1499, 10000, 5000, 1, 15, 30, true, 1),
  ('pro', 'AI Sales Pro', 2999, 25000, 15000, 3, null, 30, true, 2),
  ('business', 'Scale', 4999, 100000, 50000, 10, null, 30, true, 3)
on conflict (id) do update set
  name = excluded.name,
  price_inr = excluded.price_inr,
  total_messages = excluded.total_messages,
  ai_replies = excluded.ai_replies,
  instagram_accounts = excluded.instagram_accounts,
  automations_limit = excluded.automations_limit,
  billing_days = excluded.billing_days,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order,
  updated_at = now();
