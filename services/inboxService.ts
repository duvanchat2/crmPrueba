import { Conversation, Message, User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';
import { listChannels } from './channelsService';
import { sendText } from './kapsoService';

const formatTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const mapMessage = (row: any): Message => ({
  id: row.id,
  content: row.content,
  senderId: row.sender_id,
  timestamp: formatTime(row.created_at),
  type: row.type || 'text',
  status: row.status || 'sent',
  aiAgentId: row.ai_agent_id || undefined,
  isAutoReplied: !!row.is_auto_replied,
  scheduledAt: row.scheduled_at || undefined,
});

export async function listConversations(currentUser: User): Promise<Conversation[]> {
  if (!hasSupabaseConfig || !supabase) return [];

  const tenantId = currentUser.tenantId || null;
  const convQuery = supabase
    .from('conversations')
    .select('*')
    .order('updated_at', { ascending: false });

  const { data: convRows, error: convError } = tenantId
    ? await convQuery.eq('tenant_id', tenantId)
    : await convQuery;

  if (convError) throw convError;
  const rows = convRows || [];
  if (!rows.length) return [];

  const ids = rows.map((r) => r.id);
  const { data: msgRows, error: msgError } = await supabase
    .from('messages')
    .select('*')
    .in('conversation_id', ids)
    .order('created_at', { ascending: true });

  if (msgError) throw msgError;

  const grouped = new Map<string, Message[]>();
  (msgRows || []).forEach((m: any) => {
    const arr = grouped.get(m.conversation_id) || [];
    arr.push(mapMessage(m));
    grouped.set(m.conversation_id, arr);
  });

  return rows.map((r: any) => ({
    id: r.id,
    contactId: r.contact_id,
    lastMessage: r.last_message || '',
    lastMessageTime: formatTime(r.updated_at),
    unreadCount: r.unread_count || 0,
    status: r.status || 'open',
    channel: 'whatsapp',
    messages: grouped.get(r.id) || [],
  }));
}

export async function ensureConversationForContact(currentUser: User, contactId: string): Promise<string> {
  if (!hasSupabaseConfig || !supabase) return crypto.randomUUID();

  const tenantId = currentUser.tenantId || null;
  const query = supabase
    .from('conversations')
    .select('id')
    .eq('contact_id', contactId)
    .order('created_at', { ascending: false })
    .limit(1);

  const { data: existing, error: existingError } = tenantId
    ? await query.eq('tenant_id', tenantId)
    : await query;

  if (existingError) throw existingError;
  if (existing && existing.length > 0) return existing[0].id;

  let resolvedTenant = tenantId;
  if (!resolvedTenant) {
    const { data: firstTenant } = await supabase
      .from('tenants')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .single();
    resolvedTenant = firstTenant?.id || null;
  }

  if (!resolvedTenant) throw new Error('No hay tenant disponible para crear conversación.');

  const { data: created, error: createError } = await supabase
    .from('conversations')
    .insert({
      tenant_id: resolvedTenant,
      contact_id: contactId,
      channel: 'whatsapp',
      status: 'open',
      unread_count: 0,
      last_message: '',
    })
    .select('id')
    .single();

  if (createError) throw createError;
  return created.id;
}

export async function sendMessage(input: {
  conversationId: string;
  content: string;
  aiAgentId?: string;
  isAutoReplied?: boolean;
  contactPhone?: string;
  currentUser?: User;
}): Promise<Message> {
  if (!hasSupabaseConfig || !supabase) {
    return {
      id: crypto.randomUUID(),
      content: input.content,
      senderId: 'me',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'text',
      status: 'sent',
      aiAgentId: input.aiAgentId,
      isAutoReplied: input.isAutoReplied,
    };
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: input.conversationId,
      sender_id: 'me',
      content: input.content,
      type: 'text',
      status: 'sent',
      ai_agent_id: input.aiAgentId || null,
      is_auto_replied: !!input.isAutoReplied,
    })
    .select('*')
    .single();

  if (error) throw error;

  await supabase
    .from('conversations')
    .update({
      last_message: input.content,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.conversationId);

  if (input.contactPhone) {
    try {
      const channels = await listChannels(input.currentUser!);
      const kapsoChannel = channels.find(
        (ch) => ch.provider === 'whatsapp_cloud' || ch.provider === 'whatsapp_kapso'
      );
      const kapsoApiKey = kapsoChannel?.config?.kapsoApiKey;
      const phoneNumberId = kapsoChannel?.config?.phoneNumberId;
      if (kapsoApiKey && phoneNumberId) {
        const result = await sendText(kapsoApiKey, phoneNumberId, input.contactPhone, input.content);
        if (result.error) {
          console.error('Kapso send error:', result.error);
        }
      }
    } catch (e) {
      console.error('Error sending via Kapso:', e);
    }
  }

  return mapMessage(data);
}
