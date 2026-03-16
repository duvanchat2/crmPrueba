
import React, { useState, useRef, useEffect } from 'react';
import { MOCK_CONVERSATIONS, MOCK_CONTACTS, MOCK_AGENTS } from '../constants';
import { Conversation, Message, AiAgent, User, Contact } from '../types';
import { hasSupabaseConfig } from '../services/supabaseClient';
import { listConversations, sendMessage } from '../services/inboxService';
import { listContactsMap } from '../services/contactLookupService';
import { listAgents } from '../services/agentsService';
import { saveContact } from '../services/contactsService';
import { createTask, listTasks, ContactTask } from '../services/tasksService';
import { Search, Send, Paperclip, Smile, Phone, CheckCheck, Sparkles, Bot, X, Clock, AlertCircle, Cpu, Loader2 } from 'lucide-react';
import { getSmartReply, analyzeSentiment } from '../services/geminiService';

const Inbox = ({ currentUser }: { currentUser: User }) => {
  const [conversations, setConversations] = useState<Conversation[]>(hasSupabaseConfig ? [] : MOCK_CONVERSATIONS);
  const [contactsMap, setContactsMap] = useState<Record<string, Contact>>(hasSupabaseConfig ? {} : MOCK_CONTACTS);
  const [agents, setAgents] = useState<AiAgent[]>(hasSupabaseConfig ? [] : MOCK_AGENTS);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(hasSupabaseConfig ? null : MOCK_CONVERSATIONS[0].id);
  const [inputText, setInputText] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isAutoTyping, setIsAutoTyping] = useState(false);
  const [sentiment, setSentiment] = useState<string>('Analyzing...');
  const [notesDraft, setNotesDraft] = useState('');
  const [followUpAt, setFollowUpAt] = useState('');
  const [onboardingAt, setOnboardingAt] = useState('');
  const [conversationTasks, setConversationTasks] = useState<ContactTask[]>([]);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [conversationSearch, setConversationSearch] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);
  const [tagsDraft, setTagsDraft] = useState('');
  
  const activeAgents = agents.filter(a => a.isActive);
  const autoAgent = agents.find(a => a.isActive && a.isAutoReplyEnabled);
  
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [draftAgentId, setDraftAgentId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedSearch = localStorage.getItem('inbox_conversation_search');
    const savedTag = localStorage.getItem('inbox_tag_filter');
    if (savedSearch) setConversationSearch(savedSearch);
    if (savedTag) setSelectedTagFilter(savedTag === '__ALL__' ? null : savedTag);
  }, []);

  useEffect(() => {
    localStorage.setItem('inbox_conversation_search', conversationSearch);
  }, [conversationSearch]);

  useEffect(() => {
    localStorage.setItem('inbox_tag_filter', selectedTagFilter ?? '__ALL__');
  }, [selectedTagFilter]);

  useEffect(() => {
    const loadInbox = async () => {
      if (!hasSupabaseConfig) return;
      try {
        const [convRows, contactRows, agentRows] = await Promise.all([
          listConversations(currentUser),
          listContactsMap(currentUser),
          listAgents(currentUser),
        ]);

        if (Object.keys(contactRows).length) setContactsMap(contactRows);
        if (agentRows.length) setAgents(agentRows);
        if (convRows.length) {
          setConversations(convRows);
          const stillExists = convRows.some((c) => c.id === selectedConvId);
          setSelectedConvId(stillExists ? selectedConvId : convRows[0].id);
        }
      } catch (e) {
        console.error('Error loading inbox from Supabase', e);
      }
    };

    loadInbox();
  }, [currentUser.id]);

  const allConversationTags = Array.from(new Set(
    conversations.flatMap((c) => (contactsMap[c.contactId]?.tags || []))
  ));

  const filteredConversations = conversations.filter((c) => {
    const contact = contactsMap[c.contactId];
    if (!contact) return false;
    const matchesSearch = conversationSearch
      ? `${contact.name} ${c.lastMessage}`.toLowerCase().includes(conversationSearch.toLowerCase())
      : true;
    const matchesTag = selectedTagFilter ? (contact.tags || []).includes(selectedTagFilter) : true;
    return matchesSearch && matchesTag;
  });

  const selectedConversation = conversations.find(c => c.id === selectedConvId);
  const selectedContact = selectedConversation ? contactsMap[selectedConversation.contactId] : null;
  const activeAgent = agents.find(a => a.id === selectedAgentId);
  const draftAgent = draftAgentId ? agents.find(a => a.id === draftAgentId) : null;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!selectedAgentId && activeAgents.length > 0) {
      setSelectedAgentId(activeAgents[0].id);
    }
  }, [activeAgents.length]);

  useEffect(() => {
    setNotesDraft(selectedContact?.notes || '');
    setTagsDraft((selectedContact?.tags || []).join(', '));

    const loadTasks = async () => {
      if (!selectedContact || !hasSupabaseConfig) {
        setConversationTasks([]);
        return;
      }
      try {
        const rows = await listTasks(currentUser);
        setConversationTasks(rows.filter((t) => t.contactId === selectedContact.id && t.status === 'pending'));
      } catch {
        setConversationTasks([]);
      }
    };

    loadTasks();
  }, [selectedContact?.id]);

  useEffect(() => {
    scrollToBottom();
    if (selectedConversation) {
        setSentiment("Analyzing...");
        analyzeSentiment(selectedConversation.messages).then(setSentiment);
        
        // AUTO-REPLY LOGIC SIMULATION
        // If the last message is from the customer and autoAgent is enabled
        const lastMsg = selectedConversation.messages[selectedConversation.messages.length - 1];
        if (lastMsg && lastMsg.senderId !== 'me' && autoAgent && !isAutoTyping) {
            triggerAutoReply(selectedConversation, autoAgent);
        }
    }
  }, [selectedConversation]);

  useEffect(() => {
    if (!selectedConversation || !selectedContact || !conversationTasks.length) return;
    const now = Date.now();
    const staleTask = conversationTasks.find((t) => {
      if (!t.dueAt) return false;
      return now - new Date(t.dueAt).getTime() >= 24 * 60 * 60 * 1000;
    });

    if (staleTask) {
      const suggestion = `Hola ${selectedContact.name.split(' ')[0] || ''} 👋 Te escribo para retomar: ${staleTask.title}. ¿Lo avanzamos hoy?`;
      setInputText((curr) => curr || suggestion);
    }
  }, [selectedConversation?.id, selectedContact?.id, conversationTasks.length]);

  const triggerAutoReply = async (conv: Conversation, agent: AiAgent) => {
    setIsAutoTyping(true);
    
    // Simulate thinking delay
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const contact = contactsMap[conv.contactId];
    const suggestion = await getSmartReply(
        conv.messages, 
        contact?.notes || '', 
        agent.systemInstruction
    );

    const fallbackAutoMessage: Message = {
        id: 'auto-' + Date.now(),
        content: suggestion,
        senderId: 'me',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'text',
        status: 'sent',
        aiAgentId: agent.id,
        isAutoReplied: true
    };

    const autoMessage = hasSupabaseConfig
      ? await sendMessage({
          conversationId: conv.id,
          content: suggestion,
          aiAgentId: agent.id,
          isAutoReplied: true,
        })
      : fallbackAutoMessage;

    setConversations(prev => prev.map(c => {
        if (c.id === conv.id) {
            return {
                ...c,
                messages: [...c.messages, autoMessage],
                lastMessage: suggestion,
                lastMessageTime: 'Ahora'
            };
        }
        return c;
    }));

    setIsAutoTyping(false);
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || !selectedConvId) return;

    if (hasSupabaseConfig) {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(selectedConvId)) {
        alert('Esta conversación es de demo. Recarga Inbox o crea una conversación real en Supabase.');
        return;
      }
    }

    const fallbackMessage: Message = {
      id: Date.now().toString(),
      content: inputText,
      senderId: 'me',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'text',
      status: 'sent',
      aiAgentId: draftAgentId || undefined,
    };

    try {
      const newMessage = hasSupabaseConfig
        ? await sendMessage({
            conversationId: selectedConvId,
            content: inputText,
            aiAgentId: draftAgentId || undefined,
          })
        : fallbackMessage;

      setConversations(prev => prev.map(c => {
        if (c.id === selectedConvId) {
          return {
            ...c,
            messages: [...c.messages, newMessage],
            lastMessage: inputText,
            lastMessageTime: 'Now'
          };
        }
        return c;
      }));

      setInputText('');
      setDraftAgentId(null);
    } catch (e: any) {
      console.error('Error sending message', e);
      alert(e?.message || 'No se pudo enviar el mensaje. Revisa políticas RLS de messages/conversations.');
    }
  };

  const generateAIResponse = async () => {
    if (!selectedConversation || !selectedContact || !activeAgent || !activeAgent.isActive) return;
    setIsAiLoading(true);
    
    const suggestion = await getSmartReply(
        selectedConversation.messages, 
        selectedContact.notes, 
        activeAgent.systemInstruction
    );
    
    setInputText(suggestion);
    setDraftAgentId(activeAgent.id);
    setIsAiLoading(false);
  };

  const handleSaveNotes = async () => {
    if (!selectedContact) return;
    try {
      const updated = { ...selectedContact, notes: notesDraft };
      if (hasSupabaseConfig) await saveContact(updated, currentUser);
      setContactsMap((prev) => ({ ...prev, [selectedContact.id]: updated }));
      alert('Notas guardadas ✅');
    } catch (e) {
      console.error('Error saving notes', e);
      alert('No se pudieron guardar las notas.');
    }
  };

  const handleSaveTags = async () => {
    if (!selectedContact) return;
    try {
      const tags = tagsDraft.split(',').map((t) => t.trim()).filter(Boolean);
      const updated = { ...selectedContact, tags };
      if (hasSupabaseConfig) await saveContact(updated, currentUser);
      setContactsMap((prev) => ({ ...prev, [selectedContact.id]: updated }));
      alert('Etiquetas guardadas ✅');
    } catch (e) {
      console.error('Error saving tags', e);
      alert('No se pudieron guardar etiquetas.');
    }
  };

  const handleSchedule = async (kind: 'followup' | 'onboarding') => {
    if (!selectedContact) return;
    const dateValue = kind === 'followup' ? followUpAt : onboardingAt;
    if (!dateValue) return alert('Selecciona fecha y hora.');

    try {
      const task = await createTask(currentUser, {
        contactId: selectedContact.id,
        title: kind === 'followup' ? `Follow-up con ${selectedContact.name}` : `Onboarding con ${selectedContact.name}`,
        dueAt: new Date(dateValue).toISOString(),
        tenantId: selectedContact.tenantId,
      });
      setConversationTasks((prev) => [task, ...prev]);
      if (kind === 'followup') setFollowUpAt(''); else setOnboardingAt('');
      alert('Programado ✅');
    } catch (e) {
      console.error('Error scheduling task', e);
      alert('No se pudo programar.');
    }
  };

  const handleSendReminder = async (task: ContactTask, auto = false) => {
    if (!selectedConversation || !selectedContact) return;
    try {
      const text = `Hola ${selectedContact.name.split(' ')[0] || ''} 👋 Te escribo como recordatorio sobre: ${task.title}. ¿Te viene bien que lo avancemos hoy?`;
      if (auto) {
        setInputText(text);
        setDraftAgentId(null);
        alert('Sugerencia cargada ✨ (revisa y envía)');
        return;
      }

      const msg = await sendMessage({
        conversationId: selectedConversation.id,
        content: text,
      });

      setConversations((prev) => prev.map((c) => c.id === selectedConversation.id
        ? { ...c, messages: [...c.messages, msg], lastMessage: text, lastMessageTime: 'Ahora' }
        : c));
      alert('Recordatorio enviado ✅');
    } catch (e) {
      console.error('Error sending reminder', e);
      alert('No se pudo enviar recordatorio.');
    }
  };

  // Function to simulate a customer message for testing auto-reply
  const simulateCustomerMessage = () => {
    if (!selectedConvId) return;
    const incoming: Message = {
        id: 'sim-' + Date.now(),
        content: "Hola, ¿podrías darme más información sobre los precios?",
        senderId: 'customer',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'text',
        status: 'read'
    };
    setConversations(prev => prev.map(c => {
        if (c.id === selectedConvId) {
            return { ...c, messages: [...c.messages, incoming], lastMessage: incoming.content, lastMessageTime: 'Ahora' };
        }
        return c;
    }));
  };

  return (
    <div className="flex h-full bg-white border-t border-slate-200 relative">
      <div className="w-full md:w-80 lg:w-96 border-r border-slate-200 flex flex-col h-full">
        <div className="p-4 border-b border-slate-200">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-slate-800 tracking-tight">Inbox</h2>
                <button 
                    onClick={simulateCustomerMessage}
                    className="text-[10px] font-black bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-md uppercase tracking-widest text-slate-500"
                >
                    Simular Cliente
                </button>
            </div>
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input 
                    type="text" 
                    placeholder="Buscar chats..." 
                    value={conversationSearch}
                    onChange={(e) => setConversationSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border-transparent focus:bg-white focus:border-blue-500 transition-all text-sm outline-none"
                />
            </div>
          {allConversationTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1 items-center">
              <button
                onClick={() => setSelectedTagFilter(null)}
                className={`px-2 py-0.5 text-[10px] rounded-full border ${selectedTagFilter === null ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200'}`}
              >
                Todos
              </button>
              {allConversationTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTagFilter(tag)}
                  className={`px-2 py-0.5 text-[10px] rounded-full border ${selectedTagFilter === tag ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'}`}
                >
                  {tag}
                </button>
              ))}
              <button
                onClick={() => { setConversationSearch(''); setSelectedTagFilter(null); }}
                className="ml-auto px-2 py-0.5 text-[10px] rounded-full border border-slate-200 text-slate-500"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
        
        <div className="flex-1 overflow-y-auto">
            {filteredConversations.map(conv => {
                const contact = contactsMap[conv.contactId];
                if (!contact) return null;
                return (
                    <div 
                        key={conv.id}
                        onClick={() => setSelectedConvId(conv.id)}
                        className={`p-4 border-b border-slate-50 cursor-pointer hover:bg-slate-50 transition-colors ${selectedConvId === conv.id ? 'bg-blue-50/50 border-l-4 border-l-blue-600' : 'border-l-4 border-l-transparent'}`}
                    >
                        <div className="flex justify-between items-start mb-1">
                            <div className="flex items-center gap-3">
                                <img src={contact.avatar} alt={contact.name} className="w-10 h-10 rounded-full object-cover shadow-sm" />
                                <div>
                                    <h3 className="font-bold text-slate-800 text-sm leading-tight">{contact.name}</h3>
                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{conv.channel}</span>
                                </div>
                            </div>
                            <span className="text-[10px] font-bold text-slate-400">{conv.lastMessageTime}</span>
                        </div>
                        <p className="text-xs text-slate-500 truncate ml-13 pl-13">{conv.lastMessage}</p>
                    </div>
                );
            })}
        </div>
      </div>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-slate-50/30 relative">
        {selectedConversation && selectedContact ? (
            <>
                <div className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-6">
                    <button onClick={() => setIsDetailsOpen(true)} className="flex items-center gap-3 hover:bg-slate-50 rounded-xl px-2 py-1 transition-colors">
                         <img src={selectedContact.avatar} alt={selectedContact.name} className="w-10 h-10 rounded-full object-cover shadow-sm" />
                         <div className="text-left">
                            <h3 className="font-bold text-slate-800 text-sm">{selectedContact.name}</h3>
                            <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-black px-1.5 rounded bg-slate-100 text-slate-500 uppercase`}>
                                    Sentiment: {sentiment}
                                </span>
                            </div>
                         </div>
                    </button>
                    {isAutoTyping && (
                        <div className="flex items-center gap-2 bg-purple-50 px-3 py-1.5 rounded-full border border-purple-100 animate-pulse">
                            <Cpu className="w-4 h-4 text-purple-600" />
                            <span className="text-xs font-bold text-purple-700 italic">IA escribiendo...</span>
                        </div>
                    )}
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {selectedConversation.messages.map((msg) => {
                        const messageAgent = msg.aiAgentId ? agents.find(a => a.id === msg.aiAgentId) : null;
                        return (
                            <div key={msg.id} className={`flex flex-col ${msg.senderId === 'me' ? 'items-end' : 'items-start'}`}>
                                {messageAgent && msg.senderId === 'me' && (
                                    <div className="flex items-center gap-1.5 mb-1.5 mr-1">
                                        <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest">
                                            {messageAgent.name} {msg.isAutoReplied && " (Auto)"}
                                        </span>
                                        <img src={messageAgent.avatar} alt="" className="w-4 h-4 rounded-full border border-slate-200" />
                                    </div>
                                )}
                                <div className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-sm relative ${
                                    msg.senderId === 'me' 
                                    ? (msg.isAutoReplied ? 'bg-purple-600 text-white rounded-br-none border-b-4 border-purple-800' : 'bg-blue-600 text-white rounded-br-none') 
                                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                                }`}>
                                    <p>{msg.content}</p>
                                    <div className={`text-[9px] mt-1 text-right ${msg.senderId === 'me' ? 'text-blue-200' : 'text-slate-400'}`}>
                                        {msg.timestamp}
                                    </div>
                                    {msg.isAutoReplied && (
                                        <div className="absolute -left-8 top-1/2 -translate-y-1/2 p-1 bg-purple-100 rounded-full text-purple-600 shadow-sm border border-purple-200">
                                            <Cpu className="w-3 h-3" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    <div ref={messagesEndRef} />
                </div>

                <div className="p-4 bg-white border-t border-slate-200">
                    <div className="flex items-center gap-3 mb-3 px-1 overflow-x-auto pb-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">Modelos Activos:</span>
                        {activeAgents.length > 0 ? (
                            activeAgents.map(agent => (
                                <button
                                    key={agent.id}
                                    onClick={() => setSelectedAgentId(agent.id)}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold border transition-all whitespace-nowrap ${
                                        selectedAgentId === agent.id 
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-md' 
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                                    }`}
                                >
                                    <img src={agent.avatar} alt="" className="w-4 h-4 rounded-full" />
                                    {agent.name}
                                    {agent.isAutoReplyEnabled && <Cpu className="w-3 h-3 ml-1" />}
                                </button>
                            ))
                        ) : (
                            <div className="flex items-center gap-2 text-[10px] font-black text-red-500 uppercase tracking-widest animate-pulse">
                                <AlertCircle className="w-3 h-3" />
                                Sin agentes activos.
                            </div>
                        )}
                    </div>
                    
                    <div className="relative flex items-end gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                        <textarea
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={activeAgents.length > 0 ? `Responder con ${activeAgent?.name}...` : 'Escribe un mensaje...'}
                            className="flex-1 bg-transparent border-none focus:ring-0 resize-none py-3 px-2 text-sm text-slate-700 min-h-[44px]"
                            rows={1}
                        />
                        <button 
                            onClick={generateAIResponse}
                            disabled={isAiLoading || activeAgents.length === 0}
                            className={`p-2.5 rounded-xl transition-all ${isAiLoading ? 'bg-purple-100 text-purple-400' : 'bg-purple-600 text-white shadow-lg shadow-purple-100'} disabled:opacity-20`}
                        >
                            <Sparkles className={`w-5 h-5 ${isAiLoading ? 'animate-spin' : ''}`} />
                        </button>
                        <button 
                            onClick={() => handleSendMessage()}
                            disabled={!inputText.trim()}
                            className="p-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-100 hover:bg-blue-700 disabled:opacity-50"
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </>
        ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
                <Bot className="w-20 h-20 mb-4 opacity-10" />
                <p className="font-bold uppercase text-xs tracking-widest">Selecciona una conversación</p>
            </div>
        )}
      </div>

      {isDetailsOpen && selectedContact && (
        <div className="absolute inset-0 z-20 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setIsDetailsOpen(false)} />
          <aside className="relative w-full max-w-md h-full bg-white border-l border-slate-200 p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-slate-800">{selectedContact.name}</h3>
                <p className="text-xs text-slate-500">Panel de conversación</p>
              </div>
              <button onClick={() => setIsDetailsOpen(false)} className="p-2 rounded hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Notas del cliente / conversación</label>
                <textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="mt-1 w-full h-24 p-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  placeholder="Notas internas..."
                />
                <button onClick={handleSaveNotes} className="mt-1 px-2 py-1 text-xs rounded bg-slate-800 text-white">Guardar notas</button>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-600">Etiquetas (mismas que Contactos)</label>
                <input
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  className="mt-1 w-full p-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  placeholder="vip, propuesta, caliente"
                />
                <button onClick={handleSaveTags} className="mt-1 px-2 py-1 text-xs rounded bg-blue-600 text-white">Guardar etiquetas</button>
              </div>

              <div className="p-2 border border-slate-200 rounded-lg bg-slate-50">
                <p className="text-[11px] font-semibold text-slate-700">Programar follow-up</p>
                <div className="flex gap-2 mt-1">
                  <input type="datetime-local" value={followUpAt} onChange={(e) => setFollowUpAt(e.target.value)} className="flex-1 text-xs border border-slate-300 rounded px-2 py-1" />
                  <button onClick={() => handleSchedule('followup')} className="px-2 py-1 text-xs rounded bg-purple-600 text-white">Programar</button>
                </div>
              </div>

              <div className="p-2 border border-slate-200 rounded-lg bg-slate-50">
                <p className="text-[11px] font-semibold text-slate-700">Programar onboarding</p>
                <div className="flex gap-2 mt-1">
                  <input type="datetime-local" value={onboardingAt} onChange={(e) => setOnboardingAt(e.target.value)} className="flex-1 text-xs border border-slate-300 rounded px-2 py-1" />
                  <button onClick={() => handleSchedule('onboarding')} className="px-2 py-1 text-xs rounded bg-blue-600 text-white">Programar</button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-700 mb-1">Tareas pendientes</p>
                {conversationTasks.length > 0 ? (
                  <div className="space-y-1">
                    {conversationTasks.slice(0, 8).map((t) => {
                      const overdue = t.dueAt ? new Date(t.dueAt).getTime() < Date.now() : false;
                      return (
                        <div key={t.id} className={`text-xs border rounded px-2 py-1.5 ${overdue ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'}`}>
                          <div className="font-medium text-slate-700">{t.title}</div>
                          <div className="flex items-center justify-between mt-1">
                            <span className={`text-[10px] ${overdue ? 'text-red-600' : 'text-slate-500'}`}>
                              {t.dueAt ? `Vence: ${new Date(t.dueAt).toLocaleString()}` : 'Sin fecha'}
                            </span>
                            <button onClick={() => handleSendReminder(t)} className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px]">
                              Recordar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No hay tareas pendientes.</p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default Inbox;
