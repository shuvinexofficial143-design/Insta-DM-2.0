-- Phase 1: Reusable Indian D2C Template System + Fake Instagram Sandbox Support
-- Scopes:
--   'system'        -> Global curated templates visible to all authenticated users
--   'client_custom' -> Custom-trained templates assigned by Admin to a specific client
--   'workspace'     -> User-created templates saved inside their own workspace

create table if not exists public.autoreply_templates (
  id text primary key,
  title text not null,
  slug text not null unique,
  category text not null check (category in ('d2c_sales', 'comment_to_dm', 'cod_orders', 'custom_gifts', 'story_leads')),
  description text not null default '',
  badge text not null default '',
  trigger_type text not null default 'dm_ai_conversation'
    check (trigger_type in ('dm', 'comment', 'story_reply', 'dm_ai_conversation')),
  trigger_config jsonb not null default '{}'::jsonb,
  ai_config jsonb not null default '{}'::jsonb,
  data_capture_config jsonb not null default '{}'::jsonb,
  sandbox_preview_data jsonb not null default '{}'::jsonb,
  scope text not null default 'workspace' check (scope in ('system', 'client_custom', 'workspace')),
  owner_user_id text,
  assigned_client_email text,
  created_by text,
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists autoreply_templates_scope_owner_idx
  on public.autoreply_templates (scope, owner_user_id, is_active, sort_order);

create trigger autoreply_templates_updated_at
  before update on public.autoreply_templates
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_templates enable row level security;
revoke all on public.autoreply_templates from public, anon, authenticated;
grant select, insert, update, delete on public.autoreply_templates to authenticated;
grant all on public.autoreply_templates to service_role;

create policy autoreply_templates_read_visible on public.autoreply_templates
  for select to authenticated
  using (
    is_active = true
    and (
      scope = 'system'
      or owner_user_id = (select auth.uid())::text
      or exists (
        select 1 from public.autoreply_instagram_memberships m
        where m.workspace_id = autoreply_templates.owner_user_id
          and m.owner_user_id = (select auth.uid())::text
          and not m.connection_archived
      )
    )
  );

create policy autoreply_templates_workspace_insert on public.autoreply_templates
  for insert to authenticated
  with check (
    scope = 'workspace'
    and owner_user_id = (select auth.uid())::text
  );

create policy autoreply_templates_workspace_update on public.autoreply_templates
  for update to authenticated
  using (
    scope = 'workspace'
    and owner_user_id = (select auth.uid())::text
  )
  with check (
    scope = 'workspace'
    and owner_user_id = (select auth.uid())::text
  );

create policy autoreply_templates_workspace_delete on public.autoreply_templates
  for delete to authenticated
  using (
    scope = 'workspace'
    and owner_user_id = (select auth.uid())::text
  );

-- Seed 5 high-converting Indian D2C System Templates
insert into public.autoreply_templates (
  id, title, slug, category, description, badge, trigger_type,
  trigger_config, ai_config, data_capture_config, sandbox_preview_data,
  scope, owner_user_id, is_active, sort_order
) values
(
  'tpl_d2c_sales_agent',
  '24/7 D2C AI Sales Agent (Catalog + Vision)',
  'd2c-ai-sales-agent',
  'd2c_sales',
  'Answers price, size, delivery & customer photo queries automatically with matching Indian D2C catalog cards.',
  'AI Sales Pro',
  'dm_ai_conversation',
  jsonb_build_object(
    'all_or_keywords', 'ai_conversation',
    'keywords', jsonb_build_array('PRICE', 'AVAILABLE', 'SIZE', 'ORDER'),
    'smart_matching', true,
    'public_comment_replies', jsonb_build_array('Sent you a DM with full price & sizes! Check requests.', 'Details shared in your DM!'),
    'dm_handoff_text', 'Namaste! Thanks for reaching out to our store. Here is the product you asked about — share your size preference to book your order!'
  ),
  jsonb_build_object(
    'system_prompt', 'You are a warm, conversion-focused Indian D2C sales stylist for our Instagram store. Match the customer language (English, Hindi, or Hinglish). Identify product photos carefully using only verified catalog facts, mention INR price, available sizes, COD and pan-India 3-5 day shipping clearly, and guide ready buyers politely to confirm their item, size, name, phone, address and 6-digit PIN code.',
    'business_instructions', 'Pan-India delivery in 3-5 business days. Cash on Delivery (COD) and instant UPI/Cashfree payment available. Easy 7-day size exchange.',
    'tone', 'Sales Expert',
    'language', 'Auto detect',
    'catalog_matching', true,
    'vision_enabled', true,
    'followup_enabled', true,
    'followup_delay_minutes', 120,
    'handoff_enabled', true,
    'fallback_message', 'Thank you for messaging! Our stylist team will reply shortly with exact stock details.'
  ),
  jsonb_build_object(
    'enabled', true,
    'fields', jsonb_build_array('Name', 'Phone', 'Product', 'Size/Variant', 'Address', 'Pincode')
  ),
  jsonb_build_object(
    'ig_handle', 'zari_thread_boutique',
    'store_name', 'Zari & Thread Boutique',
    'posts', jsonb_build_array(
      jsonb_build_object('id', 'post_kurti', 'title', 'Festive Floral Kurti Set', 'caption', 'Festive Floral Kurti in Pure Cotton! Comment PRICE for instant DM catalog + UPI checkout link.', 'price', '₹1,299', 'sizes', jsonb_build_array('S', 'M', 'L', 'XL'), 'image_hint', 'kurti', 'default_comment', 'Price please? Size M chahiye'),
      jsonb_build_object('id', 'post_sneaker', 'title', 'CloudStreet Retro Sneakers', 'caption', 'Limited restock! Drop SIZE or LINK below to get UK sizing & Cashfree checkout.', 'price', '₹2,499', 'sizes', jsonb_build_array('UK 7', 'UK 8', 'UK 9', 'UK 10'), 'image_hint', 'sneaker', 'default_comment', 'Link bhejo bro UK 8'),
      jsonb_build_object('id', 'post_frame', 'title', 'Personalized Heart Photo Frame', 'caption', 'Custom wooden engraved gift frame. Comment GIFT to personalize with your photo!', 'price', '₹799', 'sizes', jsonb_build_array('6x8', '8x10', '12x15'), 'image_hint', 'frame', 'default_comment', 'Price and delivery time?')
    ),
    'catalog_items', jsonb_build_array(
      jsonb_build_object('id', 'sku_kurti_01', 'name', 'Ethnic Floral Kurti', 'style_number', 'ZT-01', 'price', '₹1,299', 'description', 'Breathable Mulmul cotton festive kurti. Sizes: S, M, L, XL. Pan-India free shipping & COD available.', 'cod', 'COD Available', 'delivery_time', '3-5 days across India', 'url', 'https://insta-dm-2-0.vercel.app/catalog/kurti'),
      jsonb_build_object('id', 'sku_sneaker_02', 'name', 'CloudStreet Retro Runner', 'style_number', 'CS-02', 'price', '₹2,499', 'description', 'Featherweight cushioned sole sneaker. Sizes: UK 7, UK 8, UK 9, UK 10. Prepaid UPI & COD available.', 'cod', 'COD Available', 'delivery_time', '2-4 business days', 'url', 'https://insta-dm-2-0.vercel.app/catalog/sneaker'),
      jsonb_build_object('id', 'sku_frame_03', 'name', 'Custom Heart Memory Frame', 'style_number', 'KM-03', 'price', '₹799', 'description', 'Hand-finished wooden keepsake frame customized with your photos. 6x8 and 8x10 sizes.', 'cod', 'Prepaid UPI / COD', 'delivery_time', '4-6 business days', 'url', 'https://insta-dm-2-0.vercel.app/catalog/frame')
    )
  ),
  'system', null, true, 1
),
(
  'tpl_comment_to_dm',
  'Comment-to-DM Offer & Product Link',
  'comment-to-dm-offer',
  'comment_to_dm',
  'Replies publicly to comments like "Price", "Link", "PP", "Details" and instantly DMs the product card + offer.',
  'High Conversion',
  'comment',
  jsonb_build_object(
    'all_or_keywords', 'keywords',
    'keywords', jsonb_build_array('PRICE', 'LINK', 'PP', 'DETAILS', 'COST'),
    'smart_matching', true,
    'public_comment_replies', jsonb_build_array('Sent you a DM with the product link & special offer!', 'Check your DMs — link & pricing sent!'),
    'dm_handoff_text', 'Hey! Thanks for commenting on our post. Tap below to view the product card, price & grab flat 10% OFF via UPI code INSTA10!'
  ),
  jsonb_build_object(
    'system_prompt', 'When customers follow up after receiving our Comment-to-DM link, answer questions about pricing, discount code INSTA10 (10% off prepaid UPI orders), sizing and delivery politely in concise Hinglish or English.',
    'business_instructions', 'Comment reply turns every reel inquiry into a private DM conversation automatically. Code INSTA10 gives 10% off UPI orders.',
    'tone', 'Friendly',
    'language', 'Auto detect',
    'catalog_matching', true,
    'vision_enabled', false,
    'followup_enabled', true,
    'followup_delay_minutes', 60,
    'handoff_enabled', true,
    'fallback_message', 'Here is your product link! Reply here if you need sizing help.'
  ),
  jsonb_build_object(
    'enabled', false,
    'fields', jsonb_build_array('Name', 'Phone', 'Product')
  ),
  jsonb_build_object(
    'ig_handle', 'desikicks_store',
    'store_name', 'DesiKicks D2C',
    'posts', jsonb_build_array(
      jsonb_build_object('id', 'post_reel_link', 'title', 'Monsoon Drop Sneaker Reel', 'caption', 'Comment PP or LINK for flat 10% OFF secret checkout link in your DM!', 'price', '₹2,499', 'sizes', jsonb_build_array('UK 7', 'UK 8', 'UK 9', 'UK 10'), 'image_hint', 'sneaker', 'default_comment', 'PP please!')
    ),
    'catalog_items', jsonb_build_array(
      jsonb_build_object('id', 'sku_reel_01', 'name', 'CloudStreet Retro Runner', 'style_number', 'CS-02', 'price', '₹2,499', 'description', 'Use code INSTA10 for 10% off prepaid UPI checkout. UK 7 to UK 10 available.', 'cod', 'COD + UPI Available', 'delivery_time', '2-4 business days', 'url', 'https://insta-dm-2-0.vercel.app/catalog/sneaker')
    )
  ),
  'system', null, true, 2
),
(
  'tpl_cod_collector',
  'COD Order & Address Collector',
  'cod-order-address-collector',
  'cod_orders',
  'Collects customer Name, Phone, Pincode, Address & Variant automatically inside DM for Google Sheets sync.',
  'Google Sheets Ready',
  'dm_ai_conversation',
  jsonb_build_object(
    'all_or_keywords', 'ai_conversation',
    'keywords', jsonb_build_array('COD', 'BOOK', 'BUY', 'ORDER'),
    'smart_matching', true,
    'public_comment_replies', jsonb_build_array('DMed you! Share your PIN code there to check COD.'),
    'dm_handoff_text', 'Sure! We offer Cash on Delivery across India. Please tell me your Product/Size, Full Name, Mobile Number, Delivery Address and 6-digit Pincode to confirm.'
  ),
  jsonb_build_object(
    'system_prompt', 'You are a structured Indian COD Order Specialist. First clarify the product and variant/size if not chosen yet. Then collect missing order details cleanly (at most 1-2 short questions per reply): Name, 10-digit Indian Mobile Number, Full Delivery Address, and 6-digit Pincode. Never ask again for fields already provided in the conversation. Summarise only collected fields and note Cash on Delivery availability cleanly.',
    'business_instructions', 'Free COD on orders above ₹999. Standard dispatch within 24 hours via BlueDart/Delhivery. Never confirm an order as shipped before payment/verification.',
    'tone', 'Professional',
    'language', 'Auto detect',
    'catalog_matching', true,
    'vision_enabled', true,
    'followup_enabled', true,
    'followup_delay_minutes', 120,
    'handoff_enabled', true,
    'fallback_message', 'Please share your Name, 10-digit Phone, Address and 6-digit Pincode so our dispatch team can assist you.'
  ),
  jsonb_build_object(
    'enabled', true,
    'fields', jsonb_build_array('Name', 'Phone', 'Address', 'Pincode', 'Size/Variant', 'Product')
  ),
  jsonb_build_object(
    'ig_handle', 'jaipur_craft_bazaar',
    'store_name', 'Jaipur Craft Bazaar',
    'posts', jsonb_build_array(
      jsonb_build_object('id', 'post_cod', 'title', 'Handloom Cotton Co-ord Set', 'caption', 'COD available across 19,000+ Indian pincodes! DM "COD" to place your order.', 'price', '₹1,499', 'sizes', jsonb_build_array('S', 'M', 'L', 'XL'), 'image_hint', 'kurti', 'default_comment', 'COD available in Jaipur 302001?')
    ),
    'catalog_items', jsonb_build_array(
      jsonb_build_object('id', 'sku_cod_01', 'name', 'Jaipur Block-Print Co-ord Set', 'style_number', 'JB-04', 'price', '₹1,499', 'description', '100% pure cotton two-piece co-ord set. COD available above ₹999. Free delivery across India.', 'cod', 'COD Available', 'delivery_time', '3-5 days across India', 'url', 'https://insta-dm-2-0.vercel.app/catalog/coord')
    )
  ),
  'system', null, true, 3
),
(
  'tpl_custom_gifts',
  'Custom Gift & Boutique Advisor',
  'custom-gift-boutique-advisor',
  'custom_gifts',
  'Guides customers through custom photo frames / apparel customization step-by-step with smart follow-up.',
  'Vision AI + Follow-up',
  'dm_ai_conversation',
  jsonb_build_object(
    'all_or_keywords', 'ai_conversation',
    'keywords', jsonb_build_array('GIFT', 'CUSTOM', 'FRAME', 'PHOTO'),
    'smart_matching', true,
    'public_comment_replies', jsonb_build_array('DMed you customization options & prices!'),
    'dm_handoff_text', 'Hi! We craft custom gifts personalized with your favorite memories. Tell me the occasion and which style catches your eye!'
  ),
  jsonb_build_object(
    'system_prompt', 'You are a caring Custom Gift Advisor for an Indian handmade boutique. Help buyers pick the right frame/gift style, explain customization steps (1-2 clear customer photos + custom text message + preferred size), answer Hindi/Hinglish/English naturally, quote only verified catalog pricing, and collect receiver name, message on frame, delivery city/PIN, and occasion date.',
    'business_instructions', 'Digital preview shared on DM before printing. Crafting takes 2 days; pan-India insured courier.',
    'tone', 'Friendly',
    'language', 'Hinglish',
    'catalog_matching', true,
    'vision_enabled', true,
    'followup_enabled', true,
    'followup_delay_minutes', 360,
    'handoff_enabled', true,
    'fallback_message', 'Share your occasion and design choice — our gift designer will reply soon!'
  ),
  jsonb_build_object(
    'enabled', true,
    'fields', jsonb_build_array('Name', 'Phone', 'Gift Style', 'Custom Text', 'City', 'Pincode')
  ),
  jsonb_build_object(
    'ig_handle', 'kalacraft_gifts',
    'store_name', 'KalaCraft Personalized Studio',
    'posts', jsonb_build_array(
      jsonb_build_object('id', 'post_gift', 'title', 'Anniversary Heart Memory Frame', 'caption', 'Make birthdays & anniversaries unforgettable. Comment GIFT for styles & custom pricing!', 'price', '₹799', 'sizes', jsonb_build_array('6x8', '8x10', '12x15'), 'image_hint', 'frame', 'default_comment', 'GIFT — can you add custom couple name?')
    ),
    'catalog_items', jsonb_build_array(
      jsonb_build_object('id', 'sku_gift_01', 'name', 'Heart Engraved Photo Frame', 'style_number', 'FR-01', 'price', '₹799', 'description', 'Hand-finished wooden frame with 2 custom photos & engraved quote.', 'cod', 'COD Available', 'delivery_time', '4-6 business days', 'customization', 'Yes — 1-2 photos + custom engraving', 'url', 'https://insta-dm-2-0.vercel.app/catalog/frame')
    )
  ),
  'system', null, true, 4
),
(
  'tpl_story_lead_magnet',
  'Story Mention & Reply Lead Magnet',
  'story-mention-lead-magnet',
  'story_leads',
  'Replies automatically to Instagram Story replies/mentions with discount code & catalog preview.',
  'Story Automation',
  'story_reply',
  jsonb_build_object(
    'all_or_keywords', 'keywords',
    'keywords', jsonb_build_array('VIP', 'OFFER', 'DEAL', 'YES', 'WANT'),
    'smart_matching', true,
    'story_scope', 'any_story',
    'public_comment_replies', jsonb_build_array(),
    'dm_handoff_text', 'Woohoo! Thanks for replying to our Story! Use exclusive code STORY15 for 15% OFF today — tap any card below to browse our bestsellers!'
  ),
  jsonb_build_object(
    'system_prompt', 'Thank the customer warmly for engaging with our Instagram Story, remind them about code STORY15 for 15% off today on prepaid UPI orders, and answer sizing or catalog questions briefly.',
    'business_instructions', 'Code STORY15 is valid for 24 hours on orders ₹999+. Instant UPI & Cashfree support.',
    'tone', 'Friendly',
    'language', 'Auto detect',
    'catalog_matching', true,
    'vision_enabled', false,
    'followup_enabled', false,
    'followup_delay_minutes', 120,
    'handoff_enabled', true,
    'fallback_message', 'Here is your exclusive STORY15 coupon code — reply with any item question!'
  ),
  jsonb_build_object(
    'enabled', false,
    'fields', jsonb_build_array('Name', 'Phone')
  ),
  jsonb_build_object(
    'ig_handle', 'glowveda_beauty',
    'store_name', 'GlowVeda D2C Skincare',
    'story_caption', 'Flash Sale Live! Reply "VIP" to this Story for flat 15% OFF code + bestseller kit!',
    'posts', jsonb_build_array(
      jsonb_build_object('id', 'post_story_kit', 'title', 'Vitamin C Radiance Routine Kit', 'caption', 'Flash Sale Live on Stories! Reply VIP on our Story for instant discount code.', 'price', '₹1,199', 'sizes', jsonb_build_array('Travel Trio', 'Full Kit'), 'image_hint', 'cosmetics', 'default_comment', 'VIP')
    ),
    'catalog_items', jsonb_build_array(
      jsonb_build_object('id', 'sku_story_01', 'name', 'GlowVeda Vitamin C Radiance Kit', 'style_number', 'GV-01', 'price', '₹1,199', 'description', '3-step gentle brightening routine. Dermatologically tested for Indian skin.', 'cod', 'COD Available', 'delivery_time', '2-4 business days', 'url', 'https://insta-dm-2-0.vercel.app/catalog/skincare')
    )
  ),
  'system', null, true, 5
)
on conflict (id) do update set
  title = excluded.title,
  slug = excluded.slug,
  category = excluded.category,
  description = excluded.description,
  badge = excluded.badge,
  trigger_type = excluded.trigger_type,
  trigger_config = excluded.trigger_config,
  ai_config = excluded.ai_config,
  data_capture_config = excluded.data_capture_config,
  sandbox_preview_data = excluded.sandbox_preview_data,
  scope = excluded.scope,
  is_active = excluded.is_active,
  sort_order = excluded.sort_order,
  updated_at = now();

-- 1-Click Template Clone RPC delegating cleanly to autoreply_save_automation
create or replace function public.autoreply_clone_template_to_automation(
  p_user_id text,
  p_owner_id text,
  p_template_id text,
  p_catalog_id text default null,
  p_name text default null,
  p_post_scope text default 'all_posts',
  p_selected_media jsonb default null,
  p_activate boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tpl public.autoreply_templates%rowtype;
  v_owner text := coalesce(nullif(btrim(p_owner_id), ''), p_user_id);
  v_rule_id text := 'auto_' || replace(gen_random_uuid()::text, '-', '');
  v_base_name text;
  v_candidate text;
  v_suffix integer := 2;
  v_trigger_config jsonb;
  v_actions jsonb := '[]'::jsonb;
  v_keywords jsonb;
  v_all_or_kw text;
  v_ai_prompt text;
  v_public_reply text;
  v_dm_text text;
  v_capture_enabled boolean;
  v_capture_fields jsonb;
  v_payload jsonb;
begin
  if coalesce(nullif(btrim(p_user_id), ''), '') = '' then
    return jsonb_build_object('ok', false, 'status', 400, 'error', 'Workspace ID is required.');
  end if;

  select * into v_tpl
  from public.autoreply_templates t
  where t.id = btrim(p_template_id)
    and t.is_active = true
    and (
      t.scope = 'system'
      or t.owner_user_id = p_user_id
      or t.owner_user_id = v_owner
      or exists (
        select 1 from public.autoreply_instagram_memberships m
        where m.workspace_id = p_user_id
          and m.owner_user_id = t.owner_user_id
      )
    )
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'Selected template could not be found.');
  end if;

  v_base_name := left(coalesce(nullif(btrim(p_name), ''), v_tpl.title), 110);
  v_candidate := v_base_name;
  while exists (
    select 1 from public.autoreply_documents d
    where d.user_id = p_user_id
      and d.collection = 'automations'
      and lower(btrim(d.data->>'name')) = lower(v_candidate)
  ) loop
    v_candidate := left(v_base_name, 100) || ' ' || v_suffix;
    v_suffix := v_suffix + 1;
    if v_suffix > 50 then
      v_candidate := left(v_base_name, 90) || ' ' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      exit;
    end if;
  end loop;

  v_keywords := coalesce(v_tpl.trigger_config->'keywords', '[]'::jsonb);
  v_all_or_kw := coalesce(
    nullif(v_tpl.trigger_config->>'all_or_keywords', ''),
    case when v_tpl.trigger_type = 'dm_ai_conversation' then 'ai_conversation' else 'all' end
  );
  v_capture_enabled := (v_tpl.trigger_type = 'dm_ai_conversation')
    and coalesce((v_tpl.data_capture_config->>'enabled')::boolean, true);
  v_capture_fields := coalesce(
    v_tpl.data_capture_config->'fields',
    '["Name","Phone","Address","Pincode","Size/Variant"]'::jsonb
  );

  v_trigger_config := jsonb_build_object(
    'sheets_enabled', false,
    'data_capture_enabled', v_capture_enabled,
    'data_fields', case when v_capture_enabled then v_capture_fields else '[]'::jsonb end,
    'all_or_keywords', case
      when v_tpl.trigger_type = 'dm_ai_conversation' then 'ai_conversation'
      when v_all_or_kw in ('all', 'keywords') then v_all_or_kw
      else 'keywords'
    end,
    'keywords', case when v_tpl.trigger_type = 'dm_ai_conversation' then '[]'::jsonb else v_keywords end,
    'smart_matching', coalesce((v_tpl.trigger_config->>'smart_matching')::boolean, true)
  );

  if p_post_scope = 'specific_post' and p_selected_media is not null and nullif(p_selected_media->>'id', '') is not null then
    v_trigger_config := v_trigger_config || jsonb_build_object(
      'media_scope', 'specific_media',
      'selected_media_id', p_selected_media->>'id',
      'selected_media_type', coalesce(p_selected_media->>'content_type', p_selected_media->>'media_type', ''),
      'selected_media_permalink', coalesce(p_selected_media->>'permalink', ''),
      'selected_media_thumbnail_url', coalesce(p_selected_media->>'thumbnail_url', p_selected_media->>'media_url', ''),
      'selected_media_caption', coalesce(p_selected_media->>'caption', ''),
      case when v_tpl.trigger_type = 'story_reply' then 'story_scope' else 'post_scope' end,
      case when v_tpl.trigger_type = 'story_reply' then 'specific_story' else 'specific_post' end
    );
  else
    v_trigger_config := v_trigger_config || jsonb_build_object(
      'media_scope', 'all_media',
      case when v_tpl.trigger_type = 'story_reply' then 'story_scope' else 'post_scope' end,
      case when v_tpl.trigger_type = 'story_reply' then 'any_story' else 'any_post' end
    );
  end if;

  v_public_reply := coalesce(
    nullif(v_tpl.trigger_config->'public_comment_replies'->>0, ''),
    'Sent you a DM!'
  );
  v_dm_text := coalesce(
    nullif(v_tpl.trigger_config->>'dm_handoff_text', ''),
    nullif(v_tpl.ai_config->>'fallback_message', ''),
    'Thanks for your message! Our team will assist you right away.'
  );
  v_ai_prompt := trim(
    coalesce(nullif(v_tpl.ai_config->>'system_prompt', ''), 'You are a helpful Instagram sales assistant.')
    || case when coalesce(v_tpl.ai_config->>'business_instructions', '') <> ''
         then E'\nBusiness Rules: ' || (v_tpl.ai_config->>'business_instructions')
         else '' end
    || E'\nTone: ' || coalesce(nullif(v_tpl.ai_config->>'tone', ''), 'Friendly')
    || '. Language: ' || coalesce(nullif(v_tpl.ai_config->>'language', ''), 'Auto detect')
    || '. Human handoff: ' || case when coalesce((v_tpl.ai_config->>'handoff_enabled')::boolean, true) then 'enabled' else 'disabled' end || '.'
  );

  if v_tpl.trigger_type = 'dm_ai_conversation' then
    v_actions := jsonb_build_array(
      jsonb_strip_nulls(jsonb_build_object(
        'id', 'ai_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
        'type', 'ai_chatbot',
        'catalog_id', nullif(btrim(coalesce(p_catalog_id, '')), ''),
        'ai_model', 'gpt-5.6-luna',
        'ai_system_instruction', v_ai_prompt,
        'followup_enabled', coalesce((v_tpl.ai_config->>'followup_enabled')::boolean, false),
        'followup_delay_minutes', greatest(30, least(720, coalesce((v_tpl.ai_config->>'followup_delay_minutes')::integer, 120)))
      )),
      jsonb_build_object(
        'id', 'fallback_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
        'type', 'send_dm',
        'message_text', v_dm_text
      )
    );
  else
    if v_tpl.trigger_type = 'comment' then
      v_actions := v_actions || jsonb_build_array(
        jsonb_build_object(
          'id', 'comment_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
          'type', 'reply_comment',
          'comment_reply_text', v_public_reply
        )
      );
    end if;
    v_actions := v_actions || jsonb_build_array(
      jsonb_strip_nulls(jsonb_build_object(
        'id', 'dm_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
        'type', 'send_dm',
        'message_text', v_dm_text,
        'catalog_id', case when v_tpl.trigger_type = 'dm' then nullif(btrim(coalesce(p_catalog_id, '')), '') else null end
      ))
    );
  end if;

  v_payload := jsonb_build_object(
    'id', v_rule_id,
    'name', v_candidate,
    'trigger_type', v_tpl.trigger_type,
    'trigger_config', v_trigger_config,
    'actions', v_actions,
    'status', case when p_activate then 'active' else 'paused' end,
    'template_id', v_tpl.id
  );

  return public.autoreply_save_automation(p_user_id, v_payload);
end;
$$;

revoke all on function public.autoreply_clone_template_to_automation(text, text, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.autoreply_clone_template_to_automation(text, text, text, text, text, text, jsonb, boolean) to service_role;

notify pgrst, 'reload schema';
