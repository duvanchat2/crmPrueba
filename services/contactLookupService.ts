import { Contact, User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export async function listContactsMap(currentUser: User): Promise<Record<string, Contact>> {
  if (!hasSupabaseConfig || !supabase) return {};

  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('contacts').select('*');
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;
  if (error) throw error;

  const map: Record<string, Contact> = {};
  (data || []).forEach((row: any) => {
    map[row.id] = {
      id: row.id,
      name: row.name,
      phoneNumber: row.phone_number,
      email: row.email || undefined,
      avatar: row.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(row.name)}&background=random`,
      tags: row.tags || [],
      notes: row.notes || '',
      company: row.company || undefined,
      isGroup: !!row.is_group,
      tenantId: row.tenant_id || undefined,
      leadStage: row.lead_stage || 'new',
      lastContactAt: row.last_contact_at || undefined,
      proposalFollowUpHours: row.proposal_follow_up_hours ?? undefined,
      onboardingDelayDays: row.onboarding_delay_days ?? undefined,
    };
  });

  return map;
}
