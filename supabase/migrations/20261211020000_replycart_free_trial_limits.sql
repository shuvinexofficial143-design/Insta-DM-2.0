-- Align Free Trial limits with the ReplyCart Indian D2C Free Trial specification
update public.autoreply_plans
set
  name = 'Free Trial',
  price_inr = 0,
  total_messages = 300,
  ai_replies = 150,
  instagram_accounts = 1,
  automations_limit = 2,
  billing_days = 30,
  is_active = true,
  sort_order = 0,
  updated_at = now()
where id = 'free';
