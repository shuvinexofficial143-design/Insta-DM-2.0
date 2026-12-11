/**
 * ReplyCart Platform Type Definitions
 */

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  plan: 'free' | 'starter' | 'pro' | 'business' | 'agency' | 'trial';
  message_usage?: number;
  ai_reply_usage?: number;
  carry_forward_messages?: number;
  carry_forward_ai_replies?: number;
  carry_forward_expires_at?: string;
  trial_expires_at: string; // ISO String
  created_at: string;
}

export interface InstagramAccount {
  id: string;
  ig_user_id: string;
  username: string;
  profile_pic_url: string;
  followers_count: number;
  following_count?: number;
  media_count?: number;
  account_type?: string;
  access_token?: string;
  token_expires_at: string;
  connected_at: string;
  status: 'connected' | 'disconnected' | 'expired' | 'action_required';
}

export type TriggerType = 'dm' | 'comment' | 'story_reply' | 'dm_ai_conversation';

export interface FlowInstructionNode {
  id: string;
  type: 'business' | 'qualification' | 'lead_capture' | 'sales' | 'handoff' | 'guardrail' | 'custom';
  title: string;
  instruction: string;
  enabled: boolean;
}

export interface TriggerConfig {
  data_capture_enabled?: boolean;
  data_fields?: string[];
  sheets_enabled?: boolean;
  sheet_fields?: string[];
  all_or_keywords: 'all' | 'keywords' | 'ai_conversation';
  keywords: string[];
  smart_matching?: boolean;
  story_scope?: 'any_story' | 'specific_story';
  post_scope?: 'any_post' | 'specific_post';
  specific_post_url?: string;

  // Content targeting. New comment/story automations are bound to one
  // selected Instagram post, reel, or currently active story.
  media_scope?: 'all_media' | 'specific_media';
  selected_media_id?: string;
  selected_media_type?: 'POST' | 'REEL' | 'STORY' | 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | string;
  selected_media_permalink?: string;
  selected_media_thumbnail_url?: string;
  selected_media_caption?: string;
  flow_version?: 1;
  flow_nodes?: FlowInstructionNode[];
  flow_settings?: {
    tone: string;
    language: string;
    handoff: boolean;
  };
}

export type ActionType = 'send_dm' | 'auto_like_comment' | 'reply_comment' | 'add_delay' | 'add_tag' | 'ai_chatbot';

export interface ActionButton {
  label: string;
  url: string;
}

export interface ActionItem {
  catalog_id?: string;
  id: string;
  type: ActionType;
  message_text?: string;
  delay_seconds?: number;
  buttons?: ActionButton[];
  comment_reply_text?: string;
  tag_name?: string;
  ai_system_instruction?: string;
  ai_model?: 'gpt-5.6-luna' | string;
  followup_enabled?: boolean;
  followup_delay_minutes?: number;
}

export interface Automation {
  admin_updated_at?: string;
  admin_change?: string;
  id: string;
  name: string;
  trigger_type: TriggerType;
  trigger_config: TriggerConfig;
  actions: ActionItem[];
  status: 'active' | 'paused';
  stats: {
    runs: number;
    dms_sent: number;
    unique_users: number;
    open_rate: number; // percentage, e.g. 95.8
  };
  created_at: string;
  updated_at: string;
}

export interface ContactInteraction {
  comments: number;
  dms: number;
  stories: number;
}

export interface Contact {
  ig_user_ids?: string[];
  full_name?: string;
  profile_refreshed_at?: string;
  customer_insight?: import('./lib/customerInsights').CustomerInsight;
  id: string;
  ig_username: string;
  ig_user_id: string;
  avatar_url?: string;
  first_interaction_at: string;
  last_interaction_at: string;
  interactions: ContactInteraction;
  tags?: string[];
  first_ad_source?: import('../supabase/functions/instagram-live-webhook/adAttribution').InstagramAdSource;
  last_ad_source?: import('../supabase/functions/instagram-live-webhook/adAttribution').InstagramAdSource;
  status?: 'lead' | 'converted' | 'contacted';
  is_test?: boolean;
}

export interface InboxMessage {
  server_updated_at?: string;
  image_urls?: string[];
  ad_source?: import('../supabase/functions/instagram-live-webhook/adAttribution').InstagramAdSource;
  catalog_id?: string;
  catalog_name?: string;
  catalog_elements?: Array<{title:string;image_url:string;subtitle?:string;buttons?:Array<{url:string}>}>;
  id: string;
  from_ig_id: string;
  from_username: string;
  from_avatar?: string;
  message_text: string;
  direction: 'in' | 'out';
  is_automated?: boolean;
  automation_id?: string;
  timestamp: string;
  is_read?: boolean;
  read_at?: string;
  delivery_status?: 'sending' | 'sent' | 'failed';
  is_test?: boolean;
}

export interface MetaConfig {
  app_id: string;
  app_secret: string;
  webhook_verify_token: string;
  redirect_uri: string;
  is_verified?: boolean;
}

export interface WebhookLogEvent {
  reason?: string;
  error_message?: string;
  id: string;
  timestamp: string;
  trigger_type: TriggerType | 'app_subscription';
  from_username: string;
  incoming_text: string;
  status: 'triggered' | 'ignored' | 'error' | 'success';
  is_test?: boolean;
  matched_automation_name?: string;
  response_sent?: string;
  webhook_received_at?: string;
  webhook_received_at_ms?: number;
  meta_event_timestamp?: number | string | null;
  meta_transit_delay_ms?: number | null;
  reply_api_call_start?: string;
  reply_api_call_start_ms?: number;
  reply_api_call_end?: string;
  reply_api_call_end_ms?: number;
  ig_api_duration_ms?: number;
  total_processing_duration_ms?: number;
  instance_uptime_seconds?: number;
  instance_is_warm?: boolean;
  timing_breakdown?: {
    meta_transit_delay_ms?: number | null;
    cache_lookup_duration_ms?: number;
    rule_matching_duration_ms?: number;
    reply_prep_duration_ms?: number;
    ai_gen_duration_ms?: number;
    ig_api_duration_ms?: number;
    total_pipeline_duration_ms?: number;
  };
  api_response?: any;
}

export interface SystemStats {
  open_rate: number;
  comment_replies: number;
  dms_sent: number;
  unique_contacts: number;
}

export interface PromptAnalysisResult {
  role_identity: {
    role: string;
    persona: string;
    target_audience: string;
  };
  behavior_tone: {
    tone: string;
    style_guidelines: string[];
    emoji_usage: string;
    reply_length_guideline: string;
  };
  primary_objectives: string[];
  guardrails_constraints: string[];
  knowledge_context: {
    business_name_or_type?: string;
    products_or_services: string[];
    faqs_or_policies: string[];
  };
  quality_score: number; // 0 - 100
  analysis_summary: string;
  suggestions: string[];
  missing_information: string[];
  customer_data_fields: string[];
  enhanced_structured_prompt: string;
}

export interface AdminUserOverviewItem {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  first_login_at: string;
  last_login_at: string;
  last_active_at: string;
  role: 'admin' | 'user';
  instagram: {
    username?: string | null;
    connected_at?: string | null;
    status: 'active' | 'disconnected' | 'not_connected';
    followers_count?: number;
    profile_pic_url?: string | null;
  };
  stats: {
    total_dms_sent: number;
    total_automations: number;
    total_contacts: number;
    last_activity_time: string;
  };
}

export interface AdminOverviewStats {
  totalRegisteredUsers: number;
  totalConnectedInstagram: number;
  totalDmsSent: number;
  totalActiveAutomations: number;
}

export interface AdminOverviewResponse {
  success: boolean;
  isAdmin: boolean;
  requesterEmail: string;
  overviewStats?: AdminOverviewStats;
  users: AdminUserOverviewItem[];
  totalUsers: number;
  totalAutomatedDms: number;
  totalAutomations: number;
  configuredAdmins: string[];
  error?: string;
}

export type TemplateCategory = 'd2c_sales' | 'comment_to_dm' | 'cod_orders' | 'custom_gifts' | 'story_leads';
export type TemplateScope = 'system' | 'client_custom' | 'workspace';

export interface SandboxPostItem {
  id: string;
  title: string;
  caption: string;
  price?: string;
  sizes?: string[];
  image_hint?: string;
  default_comment?: string;
}

export interface SandboxCatalogItem {
  id: string;
  name: string;
  style_number?: string;
  price: string;
  description?: string;
  cod?: string;
  delivery_time?: string;
  url?: string;
  image_hint?: string;
  images?: string[];
}

export interface AutomationTemplate {
  id: string;
  title: string;
  slug: string;
  category: TemplateCategory;
  description: string;
  badge: string;
  trigger_type: TriggerType;
  trigger_config: {
    all_or_keywords?: 'all' | 'keywords' | 'ai_conversation';
    keywords?: string[];
    smart_matching?: boolean;
    public_comment_replies?: string[];
    dm_handoff_text?: string;
  };
  ai_config: {
    system_prompt?: string;
    business_instructions?: string;
    tone?: string;
    language?: string;
    catalog_matching?: boolean;
    vision_enabled?: boolean;
    followup_enabled?: boolean;
    followup_delay_minutes?: number;
    handoff_enabled?: boolean;
    fallback_message?: string;
  };
  data_capture_config: {
    enabled?: boolean;
    fields?: string[];
  };
  sandbox_preview_data: {
    ig_handle?: string;
    store_name?: string;
    story_caption?: string;
    posts?: SandboxPostItem[];
    catalog_items?: SandboxCatalogItem[];
  };
  scope: TemplateScope;
  owner_user_id?: string | null;
  assigned_client_email?: string | null;
  created_by?: string | null;
  sort_order?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SandboxSimulationResult {
  ok: boolean;
  previewOnly?: boolean;
  sandboxMode?: boolean;
  eventType?: 'comment' | 'story_reply' | 'dm';
  matched?: boolean;
  matchedKeyword?: string | null;
  publicCommentReply?: string | null;
  dmReply?: string | null;
  reply?: string | null;
  catalog?: {
    id: string;
    name: string;
    elements?: Array<{
      id?: string;
      title: string;
      subtitle: string;
      price?: string;
      description?: string;
      image_url?: string;
      buttons?: Array<{ type: string; title: string; url: string }>;
    }>;
    message_text?: string;
  } | null;
  scannedFacts?: Record<string, string>;
  warning?: string;
  handoff?: boolean;
  simulatedFallback?: boolean;
  fallbackNotice?: string;
  error?: string;
}


