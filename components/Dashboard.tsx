import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, AlertTriangle, CheckCircle2, Target, ListTodo } from 'lucide-react';
import { User, Contact } from '../types';
import { hasSupabaseConfig } from '../services/supabaseClient';
import { listContacts } from '../services/contactsService';
import { listTasks, ContactTask } from '../services/tasksService';
import { listRecentEvents, ContactEvent } from '../services/eventsService';
import { buildAlerts } from '../services/alertsService';

const StatCard = ({ title, value, sub, icon: Icon, color }: any) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between">
    <div>
      <p className="text-slate-500 text-sm font-medium mb-1">{title}</p>
      <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
      <div className="flex items-center mt-2 text-xs font-medium text-slate-500">
        <ArrowUpRight className="w-3 h-3 mr-1" />
        {sub}
      </div>
    </div>
    <div className={`p-3 rounded-lg ${color}`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
  </div>
);

const stageCount = (contacts: Contact[], stage: string) => contacts.filter((c) => (c.leadStage || 'new') === stage).length;

const Dashboard = ({ currentUser }: { currentUser: User }) => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tasks, setTasks] = useState<ContactTask[]>([]);
  const [events, setEvents] = useState<ContactEvent[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!hasSupabaseConfig) return;
      try {
        const [c, t, e] = await Promise.all([
          listContacts(currentUser),
          listTasks(currentUser),
          listRecentEvents(currentUser, 25),
        ]);
        setContacts(c);
        setTasks(t);
        setEvents(e);
      } catch (err) {
        console.error('Dashboard load error', err);
      }
    };
    load();
  }, [currentUser.id]);

  const metrics = useMemo(() => {
    const won = stageCount(contacts, 'closed_won');
    const lost = stageCount(contacts, 'closed_lost');
    const open = contacts.length - won - lost;
    const closeRate = won + lost > 0 ? `${Math.round((won / (won + lost)) * 100)}%` : '0%';

    const pending = tasks.filter((t) => t.status === 'pending');
    const overdue = pending.filter((t) => t.dueAt && new Date(t.dueAt).getTime() < Date.now());

    return {
      totalContacts: contacts.length,
      openLeads: open,
      closeRate,
      pendingTasks: pending.length,
      overdueTasks: overdue.length,
      won,
      proposal: stageCount(contacts, 'proposal'),
      qualified: stageCount(contacts, 'qualified'),
    };
  }, [contacts, tasks]);

  const highPriority = contacts
    .filter((c) => ['proposal', 'qualified'].includes(c.leadStage || 'new'))
    .slice(0, 8);

  const alerts = buildAlerts(contacts, tasks).slice(0, 12);

  return (
    <div className="p-8 h-full overflow-y-auto bg-slate-50/30">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-800">Dashboard CRM</h1>
        <p className="text-slate-500">Estado operativo en tiempo real de pipeline, tareas y actividad.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard title="Leads abiertos" value={metrics.openLeads} sub={`Total contactos: ${metrics.totalContacts}`} icon={Target} color="bg-blue-500" />
        <StatCard title="Tasa de cierre" value={metrics.closeRate} sub={`Ganados: ${metrics.won}`} icon={CheckCircle2} color="bg-emerald-500" />
        <StatCard title="Tareas pendientes" value={metrics.pendingTasks} sub={`Vencidas: ${metrics.overdueTasks}`} icon={ListTodo} color="bg-orange-500" />
        <StatCard title="En propuesta" value={metrics.proposal} sub={`Calificados: ${metrics.qualified}`} icon={AlertTriangle} color="bg-purple-500" />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6">
        <h3 className="text-sm font-bold text-slate-800 mb-3">Centro de alertas</h3>
        {alerts.length > 0 ? (
          <div className="space-y-2">
            {alerts.map((a) => (
              <div key={a.id} className={`text-sm rounded px-3 py-2 border ${a.level === 'high' ? 'bg-red-50 border-red-200 text-red-700' : a.level === 'medium' ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                <div className="font-semibold">{a.title}</div>
                <div className="text-xs">{a.description}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Sin alertas críticas por ahora.</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-800 mb-3">Top oportunidades (Propuesta / Calificado)</h3>
          {highPriority.length > 0 ? (
            <div className="space-y-2">
              {highPriority.map((c) => (
                <div key={c.id} className="text-sm bg-slate-50 border border-slate-200 rounded px-3 py-2">
                  <div className="font-semibold text-slate-800">{c.name}</div>
                  <div className="text-xs text-slate-500">Etapa: {c.leadStage || 'new'} {c.company ? `• ${c.company}` : ''}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Sin oportunidades priorizadas por ahora.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-slate-800 mb-3">Actividad reciente</h3>
          {events.length > 0 ? (
            <div className="space-y-2">
              {events.slice(0, 10).map((e) => (
                <div key={e.id} className="text-sm bg-slate-50 border border-slate-200 rounded px-3 py-2 text-slate-700">
                  {e.summary}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Aún no hay actividad registrada.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
