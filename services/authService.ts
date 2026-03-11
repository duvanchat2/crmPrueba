import { User } from '../types';
import { MOCK_USERS } from '../constants';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export interface LoginResult {
  user: User | null;
  error?: string;
  mode: 'supabase' | 'mock';
}

const mapRole = (value?: string): User['role'] => {
  if (value === 'superadmin' || value === 'admin' || value === 'agent') return value;
  return 'agent';
};

export async function loginWithEmail(email: string, password: string): Promise<LoginResult> {
  if (!hasSupabaseConfig || !supabase) {
    const found = MOCK_USERS.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password,
    );

    if (!found) return { user: null, error: 'Credenciales inválidas.', mode: 'mock' };
    const { password: _, ...withoutPassword } = found;
    return { user: withoutPassword as User, mode: 'mock' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { user: null, error: error?.message || 'No se pudo iniciar sesión.', mode: 'supabase' };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id,full_name,email,avatar_url,role,tenant_id,phone')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    return { user: null, error: 'No se encontró perfil de usuario.', mode: 'supabase' };
  }

  const mappedUser: User = {
    id: profile.id,
    name: profile.full_name,
    email: profile.email,
    avatar: profile.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=user',
    role: mapRole(profile.role),
    tenantId: profile.tenant_id || undefined,
    phone: profile.phone || undefined,
  };

  return { user: mappedUser, mode: 'supabase' };
}

export async function logout(): Promise<void> {
  if (hasSupabaseConfig && supabase) {
    await supabase.auth.signOut();
  }
}
