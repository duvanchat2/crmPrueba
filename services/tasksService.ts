import { User } from '../types';
import { hasSupabaseConfig, supabase } from './supabaseClient';

export interface ContactTask {
  id: string;
  tenantId?: string;
  contactId: string;
  title: string;
  dueAt?: string;
  status: 'pending' | 'done';
  createdAt?: string;
}

const mapTask = (row: any): ContactTask => ({
  id: row.id,
  tenantId: row.tenant_id || undefined,
  contactId: row.contact_id,
  title: row.title,
  dueAt: row.due_at || undefined,
  status: row.status || 'pending',
  createdAt: row.created_at || undefined,
});

export async function listTasks(currentUser: User): Promise<ContactTask[]> {
  if (!hasSupabaseConfig || !supabase) return [];
  const tenantId = currentUser.tenantId || null;
  const query = supabase.from('contact_tasks').select('*').order('created_at', { ascending: false });
  const { data, error } = tenantId ? await query.eq('tenant_id', tenantId) : await query;
  if (error) throw error;
  return (data || []).map(mapTask);
}

export async function createTask(currentUser: User, task: Omit<ContactTask, 'id' | 'status'>): Promise<ContactTask> {
  if (!hasSupabaseConfig || !supabase) {
    return {
      id: crypto.randomUUID(),
      ...task,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
  }

  let tenantId = currentUser.tenantId || task.tenantId || null;
  if (!tenantId) {
    const { data: t } = await supabase.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).single();
    tenantId = t?.id || null;
  }
  if (!tenantId) throw new Error('No hay tenant disponible para crear tarea.');

  const { data, error } = await supabase
    .from('contact_tasks')
    .insert({
      tenant_id: tenantId,
      contact_id: task.contactId,
      title: task.title,
      due_at: task.dueAt || null,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw error;
  return mapTask(data);
}

export async function markTaskDone(id: string): Promise<void> {
  if (!hasSupabaseConfig || !supabase) return;
  const { error } = await supabase.from('contact_tasks').update({ status: 'done' }).eq('id', id);
  if (error) throw error;
}
