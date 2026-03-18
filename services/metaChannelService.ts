import { User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export interface MetaChannelStatus {
  businessId?: string;
  wabaId?: string;
  phoneNumberId?: string;
  status: 'pending' | 'connected' | 'error';
}

export async function getMetaStatus(currentUser: User): Promise<MetaChannelStatus | null> {
  if (!hasSupabaseConfig || !supabase) return null;
  const tenantId = currentUser.tenantId || null;
  const q = supabase.from('meta_assets').select('*').order('created_at', { ascending: false }).limit(1);
  const { data, error } = tenantId ? await q.eq('tenant_id', tenantId) : await q;
  if (error) throw error;
  const row = data?.[0];
  if (!row) return null;
  return {
    businessId: row.business_id || undefined,
    wabaId: row.waba_id || undefined,
    phoneNumberId: row.phone_number_id || undefined,
    status: row.status || 'pending',
  };
}

export async function upsertMetaPending(currentUser: User): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;
  let tenantId = currentUser.tenantId || null;
  if (!tenantId) {
    const { data: t } = await supabase.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).single();
    tenantId = t?.id || null;
  }
  if (!tenantId) return;

  const { error } = await supabase.from('meta_assets').insert({ tenant_id: tenantId, status: 'pending' });
  if (error && !String(error.message || '').includes('duplicate')) {
    // soft fail in scaffold mode
    console.error('upsertMetaPending error', error);
  }
}
