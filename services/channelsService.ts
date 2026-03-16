import { User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export interface ChatChannel {
  id: string;
  tenantId?: string;
  provider: 'whatsapp_cloud' | 'whatsapp_evolution' | 'telegram' | 'instagram';
  name: string;
  status: 'connected' | 'disconnected' | 'error';
  config: Record<string, any>;
}

const mapChannel = (row: any): ChatChannel => ({
  id: row.id,
  tenantId: row.tenant_id || undefined,
  provider: row.provider,
  name: row.name,
  status: row.status,
  config: row.config || {},
});

export async function listChannels(currentUser: User): Promise<ChatChannel[]> {
  if (!hasSupabaseConfig || !supabase) return [];
  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('chat_channels').select('*').order('created_at', { ascending: false });
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;
  if (error) throw error;
  return (data || []).map(mapChannel);
}

export async function upsertChannel(currentUser: User, channel: Partial<ChatChannel> & { provider: ChatChannel['provider']; name: string; config: Record<string, any> }): Promise<ChatChannel> {
  if (!hasSupabaseConfig || !supabase) throw new Error('Supabase no configurado');

  let tenantId = currentUser.tenantId || channel.tenantId || null;
  if (!tenantId) {
    const { data: t } = await supabase.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).single();
    tenantId = t?.id || null;
  }
  if (!tenantId) throw new Error('No hay tenant disponible para canal.');

  const payload: any = {
    tenant_id: tenantId,
    provider: channel.provider,
    name: channel.name,
    status: channel.status || 'disconnected',
    config: channel.config || {},
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('chat_channels')
    .upsert(payload, { onConflict: 'tenant_id,provider' })
    .select('*')
    .single();

  if (error) {
    const { data: inserted, error: e2 } = await supabase
      .from('chat_channels')
      .insert(payload)
      .select('*')
      .single();
    if (e2) throw e2;
    return mapChannel(inserted);
  }

  return mapChannel(data);
}
