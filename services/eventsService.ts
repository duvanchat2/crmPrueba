import { User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export interface ContactEvent {
  id: string;
  tenantId?: string;
  contactId?: string;
  type: string;
  summary: string;
  createdAt?: string;
}

const mapEvent = (row: any): ContactEvent => ({
  id: row.id,
  tenantId: row.tenant_id || undefined,
  contactId: row.contact_id || undefined,
  type: row.event_type,
  summary: row.summary,
  createdAt: row.created_at || undefined,
});

export async function listRecentEvents(currentUser: User, limit = 20): Promise<ContactEvent[]> {
  if (!hasSupabaseConfig || !supabase) return [];
  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('contact_events').select('*').order('created_at', { ascending: false }).limit(limit);
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;
  if (error) throw error;
  return (data || []).map(mapEvent);
}

export async function logEvent(currentUser: User, input: { contactId?: string; type: string; summary: string }): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;

  let tenantId = currentUser.tenantId || null;
  if (!tenantId) {
    const { data: t } = await supabase.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).single();
    tenantId = t?.id || null;
  }
  if (!tenantId) return;

  const { error } = await supabase.from('contact_events').insert({
    tenant_id: tenantId,
    contact_id: input.contactId || null,
    event_type: input.type,
    summary: input.summary,
  });

  if (error) throw error;
}
