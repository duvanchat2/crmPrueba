import { Contact, User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

const toContact = (row: any): Contact => ({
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
});

export async function listContacts(currentUser: User): Promise<Contact[]> {
  if (!hasSupabaseConfig || !supabase) return [];
  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('contacts').select('*').order('created_at', { ascending: false });
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;
  if (error) throw error;
  return (data || []).map(toContact);
}

export async function saveContact(contact: Contact, currentUser: User): Promise<Contact> {
  if (!hasSupabaseConfig || !supabase) return contact;
  const payload = {
    id: contact.id,
    tenant_id: contact.tenantId || currentUser.tenantId || null,
    name: contact.name,
    phone_number: contact.phoneNumber,
    email: contact.email || null,
    avatar_url: contact.avatar || null,
    tags: contact.tags || [],
    notes: contact.notes || '',
    company: contact.company || null,
    is_group: contact.isGroup,
  };

  const { data, error } = await supabase.from('contacts').upsert(payload, { onConflict: 'id' }).select('*').single();
  if (error) throw error;
  return toContact(data);
}

export async function deleteContact(id: string): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;
  const { error } = await supabase.from('contacts').delete().eq('id', id);
  if (error) throw error;
}
