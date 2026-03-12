import { AiAgent, User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

const mapAgent = (row: any): AiAgent => ({
  id: row.id,
  name: row.name,
  role: row.role,
  description: row.description || '',
  systemInstruction: row.system_instruction || '',
  avatar: row.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.name || 'agent')}`,
  isActive: !!row.is_active,
  isAutoReplyEnabled: !!row.is_auto_reply_enabled,
});

export async function listAgents(currentUser: User): Promise<AiAgent[]> {
  if (!hasSupabaseConfig || !supabase) return [];

  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('ai_agents').select('*').order('created_at', { ascending: true });
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;

  if (error) throw error;
  return (data || []).map(mapAgent);
}

export async function createAgent(currentUser: User, agent: Omit<AiAgent, 'id'>): Promise<AiAgent> {
  if (!hasSupabaseConfig || !supabase) throw new Error('Supabase no configurado');

  let tenantId = currentUser.tenantId || null;
  if (!tenantId) {
    const { data: t } = await supabase.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).single();
    tenantId = t?.id || null;
  }
  if (!tenantId) throw new Error('No hay tenant disponible');

  const { data, error } = await supabase
    .from('ai_agents')
    .insert({
      tenant_id: tenantId,
      name: agent.name,
      role: agent.role,
      description: agent.description,
      system_instruction: agent.systemInstruction,
      avatar_url: agent.avatar,
      is_active: agent.isActive,
      is_auto_reply_enabled: agent.isAutoReplyEnabled,
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapAgent(data);
}

export async function updateAgent(agent: AiAgent): Promise<AiAgent> {
  if (!hasSupabaseConfig || !supabase) return agent;

  const { data, error } = await supabase
    .from('ai_agents')
    .update({
      name: agent.name,
      role: agent.role,
      description: agent.description,
      system_instruction: agent.systemInstruction,
      avatar_url: agent.avatar,
      is_active: agent.isActive,
      is_auto_reply_enabled: agent.isAutoReplyEnabled,
    })
    .eq('id', agent.id)
    .select('*')
    .single();

  if (error) throw error;
  return mapAgent(data);
}

export async function deleteAgent(id: string): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;
  const { error } = await supabase.from('ai_agents').delete().eq('id', id);
  if (error) throw error;
}
