import { Contact } from '../types';
import { ContactTask } from './tasksService';

export interface AlertItem {
  id: string;
  level: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  kind: 'task_overdue' | 'lead_stale' | 'proposal_pending';
  contactId?: string;
}

export function buildAlerts(contacts: Contact[], tasks: ContactTask[]): AlertItem[] {
  const now = Date.now();
  const alerts: AlertItem[] = [];

  tasks
    .filter((t) => t.status === 'pending' && t.dueAt && new Date(t.dueAt).getTime() < now)
    .forEach((t) => {
      alerts.push({
        id: `task-${t.id}`,
        level: 'high',
        title: 'Tarea vencida',
        description: t.title,
        kind: 'task_overdue',
        contactId: t.contactId,
      });
    });

  contacts.forEach((c) => {
    const stage = c.leadStage || 'new';
    if (stage === 'proposal') {
      alerts.push({
        id: `proposal-${c.id}`,
        level: 'medium',
        title: 'Propuesta sin seguimiento',
        description: `${c.name} está en propuesta. Revisa cierre hoy.`,
        kind: 'proposal_pending',
        contactId: c.id,
      });
    }

    if (c.lastContactAt) {
      const days = (now - new Date(c.lastContactAt).getTime()) / (1000 * 60 * 60 * 24);
      if (days >= 3 && !['closed_won', 'closed_lost'].includes(stage)) {
        alerts.push({
          id: `stale-${c.id}`,
          level: 'medium',
          title: 'Lead sin contacto',
          description: `${c.name} lleva ${Math.floor(days)} días sin contacto.`,
          kind: 'lead_stale',
          contactId: c.id,
        });
      }
    }
  });

  return alerts.sort((a, b) => {
    const weight = (l: AlertItem['level']) => (l === 'high' ? 3 : l === 'medium' ? 2 : 1);
    return weight(b.level) - weight(a.level);
  });
}
