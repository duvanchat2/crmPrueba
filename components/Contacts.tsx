import React, { useEffect, useState } from 'react';
import { MOCK_CONTACTS } from '../constants';
import { Contact, LeadStage, User } from '../types';
import { hasSupabaseConfig } from '../services/supabaseClient';
import { deleteContact, listContacts, saveContact } from '../services/contactsService';
import { ensureConversationForContact, sendMessage } from '../services/inboxService';
import { getFollowUpSuggestion, isFollowUpDue, stageToLabel } from '../services/leadAutomationService';
import { ContactTask, createTask, listTasks, markTaskDone } from '../services/tasksService';
import { ContactEvent, listRecentEvents, logEvent } from '../services/eventsService';
import PipelineBoard from './PipelineBoard';
import { Search, Plus, Filter, MessageSquare, Trash2, Edit2, X, Phone, Mail, Building, Tag, User as UserIcon, Users, Sparkles, Send, CheckCircle2, ListTodo } from 'lucide-react';

const Contacts = ({ currentUser, onGoInbox, onOverdueTasksChange }: { currentUser: User; onGoInbox?: () => void; onOverdueTasksChange?: (count: number) => void }) => {
  // Convert object to array for the list
  const [contacts, setContacts] = useState<Contact[]>(Object.values(MOCK_CONTACTS));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [tasks, setTasks] = useState<ContactTask[]>([]);
  const [events, setEvents] = useState<ContactEvent[]>([]);
  const [dailySummary, setDailySummary] = useState('');
  const [automationSettings, setAutomationSettings] = useState({
    proposalFollowUpHours: 48,
    onboardingDelayDays: 1,
  });

  useEffect(() => {
    const load = async () => {
      if (!hasSupabaseConfig) return;
      try {
        const [rows, taskRows, eventRows] = await Promise.all([
          listContacts(currentUser),
          listTasks(currentUser),
          listRecentEvents(currentUser, 15),
        ]);
        setContacts(rows);
        setTasks(taskRows);
        setEvents(eventRows);
      } catch (e) {
        console.error('Error loading CRM data from Supabase', e);
      }
    };
    load();
  }, [currentUser.id]);

  useEffect(() => {
    const saved = localStorage.getItem('crm_automation_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setAutomationSettings((prev) => ({ ...prev, ...parsed }));
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('crm_automation_settings', JSON.stringify(automationSettings));
  }, [automationSettings]);

  useEffect(() => {
    const overdueCount = tasks.filter((t) => t.status === 'pending' && t.dueAt && new Date(t.dueAt).getTime() < Date.now()).length;
    onOverdueTasksChange?.(overdueCount);
  }, [tasks, onOverdueTasksChange]);
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  
  // Form State
  const initialFormState = {
    name: '',
    phoneNumber: '',
    email: '',
    company: '',
    tags: '',
    notes: '',
    isGroup: false,
    leadStage: 'new' as const,
    proposalFollowUpHours: '',
    onboardingDelayDays: '',
  };
  const [formData, setFormData] = useState(initialFormState);

  // Extract unique tags for filter
  const allTags = Array.from(new Set(contacts.flatMap(c => c.tags)));

  const dueContacts = contacts.filter(isFollowUpDue);
  const staleContacts = dueContacts.filter((c) => c.leadStage !== 'closed_won' && c.leadStage !== 'closed_lost');
  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const overdueTasks = pendingTasks.filter((t) => t.dueAt && new Date(t.dueAt).getTime() < Date.now());
  const highPriorityTasks = [
    ...overdueTasks,
    ...pendingTasks.filter((t) => !overdueTasks.some((o) => o.id === t.id)).sort((a, b) => {
      const ta = a.dueAt ? new Date(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
      const tb = b.dueAt ? new Date(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
      return ta - tb;
    }),
  ];

  // Filter Logic
  const filteredContacts = contacts.filter(contact => {
    const matchesSearch = contact.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          contact.phoneNumber.includes(searchTerm) ||
                          (contact.email && contact.email.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesTag = selectedTag ? contact.tags.includes(selectedTag) : true;
    return matchesSearch && matchesTag;
  });

  const handleEdit = (contact: Contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      phoneNumber: contact.phoneNumber,
      email: contact.email || '',
      company: contact.company || '',
      tags: contact.tags.join(', '),
      notes: contact.notes,
      isGroup: contact.isGroup,
      leadStage: (contact.leadStage || 'new') as any,
      proposalFollowUpHours: contact.proposalFollowUpHours?.toString() || '',
      onboardingDelayDays: contact.onboardingDelayDays?.toString() || '',
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this contact?')) return;

    const previous = contacts;
    setContacts(contacts.filter(c => c.id !== id));

    if (hasSupabaseConfig) {
      try {
        await deleteContact(id);
      } catch (e) {
        console.error('Delete failed, restoring contact', e);
        setContacts(previous);
      }
    }
  };

  const handleSave = async () => {
    if (!formData.name || !formData.phoneNumber) return;
    setIsSaving(true);

    const tagsArray = formData.tags.split(',').map(t => t.trim()).filter(t => t !== '');
    const proposalFollowUpHours = formData.proposalFollowUpHours ? Number(formData.proposalFollowUpHours) : undefined;
    const onboardingDelayDays = formData.onboardingDelayDays ? Number(formData.onboardingDelayDays) : undefined;

    const draft: Contact = editingContact
      ? {
          ...editingContact,
          ...formData,
          tags: tagsArray,
          avatar: editingContact.avatar,
          tenantId: editingContact.tenantId || currentUser.tenantId,
          proposalFollowUpHours,
          onboardingDelayDays,
        }
      : {
          id: crypto.randomUUID(),
          ...formData,
          tags: tagsArray,
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.name)}&background=random`,
          tenantId: currentUser.tenantId,
          proposalFollowUpHours,
          onboardingDelayDays,
        };

    try {
      const saved = hasSupabaseConfig ? await saveContact(draft, currentUser) : draft;

      if (editingContact) {
        setContacts(contacts.map(c => c.id === editingContact.id ? saved : c));
      } else {
        setContacts([saved, ...contacts]);
      }

      handleCloseModal();
    } catch (e) {
      console.error('Error saving contact', e);
      alert('No se pudo guardar el contacto.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingContact(null);
    setFormData(initialFormState);
  };

  const handleStartChat = async (contact: Contact) => {
    try {
      if (hasSupabaseConfig) {
        await ensureConversationForContact(currentUser, contact.id);
      }
      onGoInbox?.();
    } catch (e) {
      console.error('Error creating/opening conversation', e);
      alert('No se pudo abrir conversación para este contacto.');
    }
  };

  const handleSendFollowUp = async (contact: Contact) => {
    try {
      const suggestion = getFollowUpSuggestion(contact);
      const conversationId = await ensureConversationForContact(currentUser, contact.id);
      await sendMessage({ conversationId, content: suggestion, isAutoReplied: true });

      const updated = { ...contact, lastContactAt: new Date().toISOString() };
      const saved = hasSupabaseConfig ? await saveContact(updated, currentUser) : updated;
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? saved : c)));

      await logEvent(currentUser, {
        contactId: contact.id,
        type: 'followup_sent',
        summary: `Follow-up enviado a ${contact.name}`,
      });
      const freshEvents = await listRecentEvents(currentUser, 15);
      setEvents(freshEvents);

      alert('Follow-up enviado ✅');
      onGoInbox?.();
    } catch (e) {
      console.error('Error sending follow-up', e);
      alert('No se pudo enviar follow-up.');
    }
  };

  const handleStageChange = async (contact: Contact, stage: LeadStage) => {
    try {
      const updated: Contact = { ...contact, leadStage: stage };
      const saved = hasSupabaseConfig ? await saveContact(updated, currentUser) : updated;
      setContacts((prev) => prev.map((c) => (c.id === contact.id ? saved : c)));

      await logEvent(currentUser, {
        contactId: contact.id,
        type: 'stage_change',
        summary: `${contact.name} → etapa ${stageToLabel(stage)}`,
      });

      // Automation 1: proposal stage => follow-up task in configurable hours
      if (stage === 'proposal') {
        const due = new Date();
        const proposalHours = Number(contact.proposalFollowUpHours ?? automationSettings.proposalFollowUpHours ?? 48);
        due.setHours(due.getHours() + proposalHours);
        const task = await createTask(currentUser, {
          contactId: contact.id,
          title: `Follow-up de propuesta con ${contact.name}`,
          dueAt: due.toISOString(),
          tenantId: contact.tenantId,
        });
        setTasks((prev) => [task, ...prev]);

        await logEvent(currentUser, {
          contactId: contact.id,
          type: 'automation_task_created',
          summary: `Automatización: tarea de follow-up propuesta creada para ${contact.name}`,
        });
      }

      // Automation 4: closed_won => onboarding task + event
      if (stage === 'closed_won') {
        const due = new Date();
        const onboardingDays = Number(contact.onboardingDelayDays ?? automationSettings.onboardingDelayDays ?? 1);
        due.setDate(due.getDate() + onboardingDays);
        const task = await createTask(currentUser, {
          contactId: contact.id,
          title: `Onboarding inicial de ${contact.name}`,
          dueAt: due.toISOString(),
          tenantId: contact.tenantId,
        });
        setTasks((prev) => [task, ...prev]);

        await logEvent(currentUser, {
          contactId: contact.id,
          type: 'onboarding_pending',
          summary: `Automatización: onboarding pendiente para ${contact.name}`,
        });
      }

      const freshEvents = await listRecentEvents(currentUser, 15);
      setEvents(freshEvents);
    } catch (e) {
      console.error('Error updating stage', e);
      alert('No se pudo actualizar etapa del pipeline.');
    }
  };

  const handleCreateTask = async (contact: Contact) => {
    try {
      const due = new Date();
      due.setDate(due.getDate() + 1);

      const task = await createTask(currentUser, {
        contactId: contact.id,
        title: `Seguimiento con ${contact.name}`,
        dueAt: due.toISOString(),
        tenantId: contact.tenantId,
      });

      setTasks((prev) => [task, ...prev]);
      await logEvent(currentUser, {
        contactId: contact.id,
        type: 'task_created',
        summary: `Tarea creada: Seguimiento con ${contact.name}`,
      });
      const freshEvents = await listRecentEvents(currentUser, 15);
      setEvents(freshEvents);
    } catch (e) {
      console.error('Error creating task', e);
      alert('No se pudo crear tarea.');
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    try {
      const task = tasks.find((t) => t.id === taskId);
      await markTaskDone(taskId);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'done' } : t)));

      if (task) {
        await logEvent(currentUser, {
          contactId: task.contactId,
          type: 'task_done',
          summary: `Tarea completada: ${task.title}`,
        });
        const freshEvents = await listRecentEvents(currentUser, 15);
        setEvents(freshEvents);
      }
    } catch (e) {
      console.error('Error completing task', e);
      alert('No se pudo completar tarea.');
    }
  };

  const generateDailySummary = () => {
    const counts = {
      new: contacts.filter((c) => (c.leadStage || 'new') === 'new').length,
      contacted: contacts.filter((c) => c.leadStage === 'contacted').length,
      qualified: contacts.filter((c) => c.leadStage === 'qualified').length,
      proposal: contacts.filter((c) => c.leadStage === 'proposal').length,
      won: contacts.filter((c) => c.leadStage === 'closed_won').length,
      lost: contacts.filter((c) => c.leadStage === 'closed_lost').length,
    };

    const doneToday = tasks.filter((t) => t.status === 'done').length;
    const pending = tasks.filter((t) => t.status === 'pending').length;
    const overdue = tasks.filter((t) => t.status === 'pending' && t.dueAt && new Date(t.dueAt).getTime() < Date.now()).length;

    const recent = events.slice(0, 5).map((e) => `- ${e.summary}`).join('\n') || '- Sin actividad registrada';

    const text = `Cierre de día\n\nPipeline:\n- Nuevos: ${counts.new}\n- Contactados: ${counts.contacted}\n- Calificados: ${counts.qualified}\n- Propuesta: ${counts.proposal}\n- Cerrado ganado: ${counts.won}\n- Cerrado perdido: ${counts.lost}\n\nTareas:\n- Completadas: ${doneToday}\n- Pendientes: ${pending}\n- Vencidas: ${overdue}\n\nActividad reciente:\n${recent}`;

    setDailySummary(text);
  };

  return (
    <div className="p-8 h-full overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Contacts</h1>
          <p className="text-slate-500">Manage your customers, leads, and groups.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-2 rounded-lg text-sm border ${viewMode === 'table' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}`}
          >
            Tabla
          </button>
          <button
            onClick={() => setViewMode('board')}
            className={`px-3 py-2 rounded-lg text-sm border ${viewMode === 'board' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}`}
          >
            Tablero
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Contact
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="text-slate-800 font-semibold mb-3">Ajustes de automatización</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs text-slate-600">
            Follow-up al pasar a Propuesta (horas)
            <input
              type="number"
              min={1}
              value={automationSettings.proposalFollowUpHours}
              onChange={(e) => setAutomationSettings((s) => ({ ...s, proposalFollowUpHours: Number(e.target.value || 48) }))}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </label>
          <label className="text-xs text-slate-600">
            Onboarding al cerrar ganado (días)
            <input
              type="number"
              min={0}
              value={automationSettings.onboardingDelayDays}
              onChange={(e) => setAutomationSettings((s) => ({ ...s, onboardingDelayDays: Number(e.target.value || 1) }))}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </label>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="text-slate-800 font-semibold">Modo cierre de día</div>
          <div className="flex gap-2">
            <button
              onClick={generateDailySummary}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-800 text-white"
            >
              Generar resumen
            </button>
            {dailySummary && (
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(dailySummary);
                    alert('Resumen copiado ✅');
                  } catch {
                    alert('No se pudo copiar automáticamente.');
                  }
                }}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 text-slate-700"
              >
                Copiar
              </button>
            )}
          </div>
        </div>
        {dailySummary ? (
          <textarea
            value={dailySummary}
            readOnly
            className="w-full h-40 p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          />
        ) : (
          <p className="text-xs text-slate-500">Genera un resumen con estado de pipeline, tareas y actividad reciente.</p>
        )}
      </div>

      <div className={`${overdueTasks.length > 0 ? 'bg-red-50 border-red-200' : 'bg-sky-50 border-sky-200'} border rounded-xl p-4 mb-4`}>
        <div className={`flex items-center gap-2 font-semibold mb-2 ${overdueTasks.length > 0 ? 'text-red-800' : 'text-sky-800'}`}>
          <ListTodo className="w-4 h-4" />
          Tareas pendientes: {pendingTasks.length} {overdueTasks.length > 0 ? `• Vencidas hoy: ${overdueTasks.length}` : ''}
        </div>
        {pendingTasks.length > 0 ? (
          <div className="space-y-2">
            {highPriorityTasks.slice(0, 6).map((t) => {
              const c = contacts.find((x) => x.id === t.contactId);
              return (
                <div key={t.id} className={`flex items-center justify-between text-xs bg-white border rounded px-2 py-1.5 ${t.dueAt && new Date(t.dueAt).getTime() < Date.now() ? 'border-red-300' : 'border-sky-200'}`}>
                  <span className="text-slate-700">
                    {t.title} {c ? `• ${c.name}` : ''}
                  </span>
                  <button onClick={() => handleCompleteTask(t.id)} className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3 h-3" /> Hecha
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-sky-800">Sin tareas pendientes por ahora.</p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">
        <div className="flex items-center gap-2 text-slate-800 font-semibold mb-2">
          <Sparkles className="w-4 h-4" />
          Timeline reciente
        </div>
        {events.length > 0 ? (
          <div className="space-y-1.5">
            {events.slice(0, 8).map((e) => (
              <div key={e.id} className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
                {e.summary}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Aún no hay eventos registrados.</p>
        )}
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 text-amber-800 font-semibold">
            <Sparkles className="w-4 h-4" />
            Seguimientos pendientes hoy: {staleContacts.length}
          </div>
        </div>
        {staleContacts.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {staleContacts.slice(0, 8).map((c) => (
              <button
                key={c.id}
                onClick={() => handleSendFollowUp(c)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
              >
                <Send className="w-3 h-3" />
                {c.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-amber-800">No hay seguimientos vencidos por ahora.</p>
        )}
      </div>

      {/* Filters & Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input 
            type="text" 
            placeholder="Search by name, phone, or email..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>
        
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Filter className="w-4 h-4 text-slate-400" />
          <button 
            onClick={() => setSelectedTag(null)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${!selectedTag ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            All
          </button>
          {allTags.map(tag => (
            <button 
              key={tag}
              onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${tag === selectedTag ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'board' ? (
        <PipelineBoard
          contacts={filteredContacts}
          onStageChange={handleStageChange}
          onSendFollowUp={handleSendFollowUp}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Name / Group</th>
                <th className="px-6 py-4">Contact Info</th>
                <th className="px-6 py-4">Company</th>
                <th className="px-6 py-4">Pipeline</th>
                <th className="px-6 py-4">Tags</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredContacts.map((contact) => (
                <tr key={contact.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                          <img src={contact.avatar} alt={contact.name} className="w-10 h-10 rounded-full object-cover border border-slate-100" />
                          {contact.isGroup && (
                              <div className="absolute -bottom-1 -right-1 bg-purple-100 text-purple-600 rounded-full p-0.5 border border-white" title="Group Chat">
                                  <Users className="w-3 h-3" />
                              </div>
                          )}
                      </div>
                      <div>
                        <div className="font-medium text-slate-900">{contact.name}</div>
                        <div className="text-xs text-slate-400">{contact.isGroup ? 'Group Chat' : 'Individual'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {contact.phoneNumber}
                      </div>
                      {contact.email && (
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Mail className="w-3 h-3 text-slate-400" />
                          {contact.email}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                     {contact.company ? (
                         <div className="flex items-center gap-2 text-sm text-slate-700">
                             <Building className="w-3 h-3 text-slate-400" />
                             {contact.company}
                         </div>
                     ) : (
                         <span className="text-xs text-slate-400 italic">--</span>
                     )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="inline-flex items-center w-fit px-2 py-0.5 rounded text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {stageToLabel(contact.leadStage)}
                      </span>
                      {isFollowUpDue(contact) && (
                        <span className="text-[10px] font-bold text-amber-600">Follow-up pendiente</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {contact.tags.map(tag => (
                        <span key={tag} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2 opacity-100 transition-opacity">
                      <button onClick={() => handleStartChat(contact)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Message">
                          <MessageSquare className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleSendFollowUp(contact)} className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors" title="Enviar follow-up sugerido">
                          <Send className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleCreateTask(contact)} className="p-2 text-sky-600 hover:bg-sky-50 rounded-lg transition-colors" title="Crear tarea de seguimiento">
                          <ListTodo className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleEdit(contact)} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors" title="Edit">
                          <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(contact.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                          <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredContacts.length === 0 && (
                  <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                          <div className="flex flex-col items-center">
                              <UserIcon className="w-12 h-12 text-slate-300 mb-2" />
                              <p>No contacts found matching your search.</p>
                          </div>
                      </td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800">
                {editingContact ? 'Edit Contact' : 'New Contact'}
              </h3>
              <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
                <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input 
                      type="text" 
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="e.g. Jane Doe"
                    />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number *</label>
                    <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input 
                        type="text" 
                        value={formData.phoneNumber}
                        onChange={(e) => setFormData({...formData, phoneNumber: e.target.value})}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="+1 234 567 890"
                        />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input 
                        type="email" 
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="jane@example.com"
                        />
                    </div>
                  </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Company / Organization</label>
                <div className="relative">
                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input 
                      type="text" 
                      value={formData.company}
                      onChange={(e) => setFormData({...formData, company: e.target.value})}
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="Acme Corp"
                    />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tags (comma separated)</label>
                <div className="relative">
                    <Tag className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input 
                      type="text" 
                      value={formData.tags}
                      onChange={(e) => setFormData({...formData, tags: e.target.value})}
                      className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="vip, lead, support"
                    />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Etapa del pipeline</label>
                <select
                  value={formData.leadStage}
                  onChange={(e) => setFormData({ ...formData, leadStage: e.target.value as any })}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="new">Nuevo</option>
                  <option value="contacted">Contactado</option>
                  <option value="qualified">Calificado</option>
                  <option value="proposal">Propuesta enviada</option>
                  <option value="closed_won">Cerrado ganado</option>
                  <option value="closed_lost">Cerrado perdido</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Follow-up propuesta (horas, opcional)</label>
                  <input
                    type="number"
                    min={1}
                    value={formData.proposalFollowUpHours}
                    onChange={(e) => setFormData({ ...formData, proposalFollowUpHours: e.target.value })}
                    className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Ej. 24"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Onboarding ganado (días, opcional)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.onboardingDelayDays}
                    onChange={(e) => setFormData({ ...formData, onboardingDelayDays: e.target.value })}
                    className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="Ej. 1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                <textarea 
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-24 resize-none"
                  placeholder="Internal notes about this contact..."
                />
              </div>
              
              <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="isGroup"
                    checked={formData.isGroup}
                    onChange={(e) => setFormData({...formData, isGroup: e.target.checked})}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="isGroup" className="text-sm text-slate-700">This is a WhatsApp Group</label>
              </div>

            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-xl flex justify-end gap-3">
              <button 
                onClick={handleCloseModal}
                className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-white transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleSave}
                disabled={!formData.name || !formData.phoneNumber || isSaving}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Guardando...' : (editingContact ? 'Save Changes' : 'Create Contact')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Contacts;