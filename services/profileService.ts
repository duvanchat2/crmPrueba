import { User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

const mapUser = (row: any): User => ({
  id: row.id,
  name: row.full_name,
  email: row.email,
  avatar: row.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(row.full_name || row.email || 'user')}`,
  role: row.role,
  tenantId: row.tenant_id || undefined,
  phone: row.phone || undefined,
});

export async function listTeamUsers(currentUser: User): Promise<User[]> {
  if (!hasSupabaseConfig || !supabase) return [];

  let query = supabase.from('profiles').select('id,full_name,email,avatar_url,role,tenant_id,phone').order('created_at', { ascending: true });

  if (currentUser.role !== 'superadmin') {
    query = query.eq('tenant_id', currentUser.tenantId || '');
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapUser);
}

export async function updateTeamUser(user: User): Promise<User> {
  if (!hasSupabaseConfig || !supabase) return user;

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: user.name,
      role: user.role,
      phone: user.phone || null,
      avatar_url: user.avatar || null,
      tenant_id: user.tenantId || null,
    })
    .eq('id', user.id)
    .select('id,full_name,email,avatar_url,role,tenant_id,phone')
    .single();

  if (error) throw error;
  return mapUser(data);
}

export async function createTeamUser(input: {
  name: string;
  email: string;
  password: string;
  role: 'agent' | 'admin';
  tenantId?: string;
}): Promise<User> {
  if (!hasSupabaseConfig || !supabase) {
    throw new Error('Supabase no configurado');
  }

  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

  // Isolated client to avoid replacing current browser session
  const { createClient } = await import('@supabase/supabase-js');
  const tempClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const signUp = await tempClient.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.name,
        role: input.role,
      },
    },
  });

  if (signUp.error || !signUp.data.user?.id) {
    throw new Error(signUp.error?.message || 'No se pudo crear el usuario en Auth');
  }

  const newId = signUp.data.user.id;

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: input.name,
      role: input.role,
      tenant_id: input.tenantId || null,
    })
    .eq('id', newId)
    .select('id,full_name,email,avatar_url,role,tenant_id,phone')
    .single();

  if (error) throw error;
  return mapUser(data);
}
