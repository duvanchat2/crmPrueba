import { Tenant } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

const toTenant = (row: any): Tenant => ({
  id: row.id,
  name: row.name,
  contactPerson: row.contact_person || '',
  email: row.email || '',
  phoneNumber: row.phone_number || '',
  address: row.address || '',
  plan: row.plan || 'basic',
  status: row.status || 'trial',
  users: row.users_count || 0,
  monthlyRevenue: row.monthly_revenue || 0,
  nextBilling: row.next_billing || '',
  logoUrl: row.logo_url || undefined,
});

const toRow = (tenant: Tenant) => ({
  id: tenant.id,
  name: tenant.name,
  contact_person: tenant.contactPerson,
  email: tenant.email,
  phone_number: tenant.phoneNumber,
  address: tenant.address,
  plan: tenant.plan,
  status: tenant.status,
  users_count: tenant.users,
  monthly_revenue: tenant.monthlyRevenue,
  next_billing: tenant.nextBilling || null,
  logo_url: tenant.logoUrl || null,
});

export async function listTenants(): Promise<Tenant[]> {
  if (!hasSupabaseConfig || !supabase) return [];
  const { data, error } = await supabase.from('tenants').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(toTenant);
}

export async function upsertTenants(tenants: Tenant[]): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;
  const payload = tenants.map(toRow);
  const { error } = await supabase.from('tenants').upsert(payload, { onConflict: 'id' });
  if (error) throw error;
}
