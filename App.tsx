import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Menu,
  Building2,
  Box,
  Bot,
  Megaphone,
  UserCircle,
  ShieldCheck,
  UserPlus,
  BookOpen,
  Bell,
  X
} from 'lucide-react';
import Inbox from './components/Inbox';
import Dashboard from './components/Dashboard';
import ResellerPortal from './components/ResellerPortal';
import AiAgents from './components/AiAgents';
import IntegrationSettings from './components/IntegrationSettings';
import Contacts from './components/Contacts';
import Campaigns from './components/Campaigns';
import Billing from './components/Billing';
import Documentation from './components/Documentation';
import TeamManagement from './components/TeamManagement';
import Profile from './components/Profile';
import Login from './components/Login';
import { User, Tenant } from './types';
import { MOCK_USERS, MOCK_TENANTS } from './constants';
import { loginWithEmail, logout as authLogout } from './services/authService';
import { hasSupabaseConfig, supabase } from './services/supabaseClient';
import { listTenants, upsertTenants } from './services/tenantService';
import { listContacts } from './services/contactsService';
import { listTasks } from './services/tasksService';
import { buildAlerts, AlertItem } from './services/alertsService';

export type View = 'dashboard' | 'inbox' | 'contacts' | 'reseller' | 'settings' | 'agents' | 'campaigns' | 'billing' | 'team' | 'documentation' | 'profile';

const App = () => {
  // Database Simulation State
  const [dbUsers, setDbUsers] = useState<User[]>([]);
  const [dbTenants, setDbTenants] = useState<Tenant[]>([]);
  const [platformLogo, setPlatformLogo] = useState('https://picsum.photos/id/1/200/200'); // Default platform logo
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<View>('inbox');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [overdueTasksCount, setOverdueTasksCount] = useState(0);
  const [alertsCount, setAlertsCount] = useState(0);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [seenAlerts, setSeenAlerts] = useState<string[]>([]);
  const [snoozeUntil, setSnoozeUntil] = useState<number | null>(null);

  // Initialize DB from LocalStorage or Mocks
  useEffect(() => {
    const savedUsers = localStorage.getItem('iads_users');
    const savedTenants = localStorage.getItem('iads_tenants');
    const savedLogo = localStorage.getItem('iads_platform_logo');

    if (savedUsers) setDbUsers(JSON.parse(savedUsers));
    else {
      setDbUsers(MOCK_USERS);
      localStorage.setItem('iads_users', JSON.stringify(MOCK_USERS));
    }

    if (savedTenants) setDbTenants(JSON.parse(savedTenants));
    else {
      setDbTenants(MOCK_TENANTS);
      localStorage.setItem('iads_tenants', JSON.stringify(MOCK_TENANTS));
    }

    if (savedLogo) setPlatformLogo(savedLogo);
  }, []);

  useEffect(() => {
    const restoreSupabaseSession = async () => {
      if (!hasSupabaseConfig || !supabase) return;
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user;
      if (!sessionUser) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('id,full_name,email,avatar_url,role,tenant_id,phone')
        .eq('id', sessionUser.id)
        .single();

      if (profile) {
        setUser({
          id: profile.id,
          name: profile.full_name,
          email: profile.email,
          avatar: profile.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=user',
          role: (profile.role as User['role']) || 'agent',
          tenantId: profile.tenant_id || undefined,
          phone: profile.phone || undefined,
        });
      }
    };

    restoreSupabaseSession();
  }, []);

  useEffect(() => {
    const loadSupabaseTenants = async () => {
      if (!user || !hasSupabaseConfig) return;
      try {
        const tenants = await listTenants();
        if (tenants.length) {
          setDbTenants(tenants);
          localStorage.setItem('iads_tenants', JSON.stringify(tenants));
        }
      } catch (e) {
        console.error('Error loading tenants from Supabase', e);
      }
    };

    loadSupabaseTenants();
  }, [user?.id]);

  useEffect(() => {
    const savedSeen = localStorage.getItem('crm_seen_alerts');
    const savedSnooze = localStorage.getItem('crm_alerts_snooze_until');
    if (savedSeen) {
      try { setSeenAlerts(JSON.parse(savedSeen)); } catch {}
    }
    if (savedSnooze) {
      const n = Number(savedSnooze);
      if (!Number.isNaN(n)) setSnoozeUntil(n);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('crm_seen_alerts', JSON.stringify(seenAlerts));
  }, [seenAlerts]);

  useEffect(() => {
    if (snoozeUntil) localStorage.setItem('crm_alerts_snooze_until', String(snoozeUntil));
    else localStorage.removeItem('crm_alerts_snooze_until');
  }, [snoozeUntil]);

  useEffect(() => {
    const loadGlobalAlerts = async () => {
      if (!user || !hasSupabaseConfig) return;
      try {
        const [contacts, tasks] = await Promise.all([
          listContacts(user),
          listTasks(user),
        ]);
        const nextAlerts = buildAlerts(contacts, tasks);
        setAlerts(nextAlerts);

        const now = Date.now();
        const snoozed = snoozeUntil && now < snoozeUntil;
        const visibleCount = snoozed ? 0 : nextAlerts.filter((a) => !seenAlerts.includes(a.id)).length;
        setAlertsCount(visibleCount);
      } catch (e) {
        console.error('Error loading global alerts count', e);
      }
    };

    loadGlobalAlerts();
  }, [user?.id, currentView, overdueTasksCount, seenAlerts, snoozeUntil]);

  // Update LocalStorage whenever DB changes
  const updateUsers = (newUsers: User[]) => {
    setDbUsers(newUsers);
    localStorage.setItem('iads_users', JSON.stringify(newUsers));
    // If current user is updated, update the local user state too
    if (user) {
      const updatedMe = newUsers.find(u => u.id === user.id);
      if (updatedMe) setUser(updatedMe);
    }
  };

  const updateTenants = (newTenants: Tenant[]) => {
    setDbTenants(newTenants);
    localStorage.setItem('iads_tenants', JSON.stringify(newTenants));

    if (hasSupabaseConfig) {
      upsertTenants(newTenants).catch((e) => console.error('Failed syncing tenants to Supabase', e));
    }
  };

  const updatePlatformLogo = (newLogo: string) => {
    setPlatformLogo(newLogo);
    localStorage.setItem('iads_platform_logo', newLogo);
  };

  const handleLogin = async (email: string, password: string): Promise<{ error?: string; mode: 'supabase' | 'mock' }> => {
    const result = await loginWithEmail(email, password);

    if (result.user) {
      setUser(result.user);
      setCurrentView('inbox');
      return { mode: result.mode };
    }

    return { error: result.error || 'No se pudo iniciar sesión.', mode: result.mode };
  };

  const handleLogout = async () => {
    await authLogout();
    setUser(null);
    setCurrentView('inbox');
    setIsSidebarOpen(false);
  };

  if (!user) {
    return <Login onLogin={handleLogin} users={dbUsers} />;
  }

  const isSuperAdmin = user.role === 'superadmin';
  const isAdmin = user.role === 'admin';
  const isAgent = user.role === 'agent';

  // Get current branding logo
  const currentTenant = dbTenants.find(t => t.id === user.tenantId);
  const brandingLogo = (isAdmin || isAgent) && currentTenant?.logoUrl
    ? currentTenant.logoUrl
    : platformLogo;

  const NavItem = ({ view, icon: Icon, label, hidden = false }: { view: View; icon: any; label: string; hidden?: boolean }) => {
    if (hidden) return null;
    return (
      <button
        type="button"
        onClick={() => {
          setCurrentView(view);
          setIsSidebarOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 transition-all ${currentView === view
            ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 translate-x-1'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
          }`}
      >
        <Icon className="w-5 h-5" />
        <span className="font-semibold text-sm">{label}</span>
      </button>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 animate-in fade-in duration-700">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 md:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside className={`
        fixed md:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 ease-in-out flex flex-col
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        <div className="h-20 flex items-center px-6 border-b border-slate-100 overflow-hidden">
          <div className="flex items-center gap-3">
            <img
              src={brandingLogo}
              alt="Logo"
              className="w-10 h-10 rounded-xl object-cover shadow-sm bg-slate-50 border border-slate-100"
            />
            <div className="min-w-0">
              <span className="text-lg font-black text-slate-800 tracking-tight block leading-none truncate">
                {currentTenant && (isAdmin || isAgent) ? currentTenant.name : 'IADS'}
              </span>
              <span className="text-[10px] text-blue-500 font-bold uppercase tracking-widest truncate block">
                {currentTenant && (isAdmin || isAgent) ? 'Agency Portal' : 'Platform'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 px-4 py-6 overflow-y-auto scrollbar-hide">
          <div className="mb-8">
            <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Módulos</p>
            <NavItem view="dashboard" icon={LayoutDashboard} label={alertsCount > 0 ? `Dashboard (${alertsCount})` : 'Dashboard'} />
            <NavItem view="inbox" icon={MessageSquare} label="Inbox" />
            <NavItem view="contacts" icon={Users} label={overdueTasksCount > 0 ? `Contactos (${overdueTasksCount})` : 'Contactos'} />
            <NavItem view="campaigns" icon={Megaphone} label="Campañas" hidden={isAgent} />
          </div>

          <div className="mb-8">
            <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Inteligencia</p>
            <NavItem view="agents" icon={Bot} label="Agentes AI" hidden={isAgent} />
          </div>

          {(isSuperAdmin || isAdmin) && (
            <div className="mb-8">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Administración</p>
              <NavItem view="reseller" icon={Building2} label="Reseller Portal" hidden={!isSuperAdmin} />
              <NavItem view="team" icon={UserPlus} label="Gestionar Equipo" hidden={!(isAdmin || isSuperAdmin)} />
              <NavItem view="billing" icon={Box} label="Planes y Pagos" hidden={isSuperAdmin} />
              <NavItem view="settings" icon={Settings} label="Configuración" />
              <NavItem view="documentation" icon={BookOpen} label="Documentación" />
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50 relative">
          <button
            onClick={() => setIsAlertsOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border bg-white border-slate-200 shadow-sm hover:border-blue-300 mb-3"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Bell className="w-4 h-4" /> Alertas
            </span>
            {alertsCount > 0 && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">{alertsCount}</span>}
          </button>

          {isAlertsOpen && (
            <div className="absolute bottom-44 left-4 right-4 bg-white border border-slate-200 rounded-xl shadow-xl p-3 max-h-80 overflow-y-auto z-50">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Centro de alertas</p>
                <button onClick={() => setIsAlertsOpen(false)} className="p-1 rounded hover:bg-slate-100"><X className="w-3 h-3" /></button>
              </div>

              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => {
                    setSeenAlerts((prev) => Array.from(new Set([...prev, ...alerts.map((a) => a.id)])));
                  }}
                  className="px-2 py-1 text-[10px] rounded border border-slate-200 text-slate-600"
                >
                  Marcar todo visto
                </button>
                <button
                  onClick={() => setSnoozeUntil(Date.now() + 24 * 60 * 60 * 1000)}
                  className="px-2 py-1 text-[10px] rounded border border-slate-200 text-slate-600"
                >
                  Silenciar 24h
                </button>
                {snoozeUntil && Date.now() < snoozeUntil && (
                  <button
                    onClick={() => setSnoozeUntil(null)}
                    className="px-2 py-1 text-[10px] rounded border border-slate-200 text-slate-600"
                  >
                    Reactivar
                  </button>
                )}
              </div>

              {alerts.filter((a) => !seenAlerts.includes(a.id)).length > 0 ? (
                <div className="space-y-1.5">
                  {alerts.filter((a) => !seenAlerts.includes(a.id)).slice(0, 12).map((a) => (
                    <div key={a.id} className={`text-xs border rounded px-2 py-1.5 ${a.level === 'high' ? 'bg-red-50 border-red-200 text-red-700' : a.level === 'medium' ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold">{a.title}</div>
                          <div>{a.description}</div>
                        </div>
                        <button
                          onClick={() => setSeenAlerts((prev) => Array.from(new Set([...prev, a.id])))}
                          className="px-1.5 py-0.5 rounded border border-current text-[10px]"
                        >
                          Visto
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Sin alertas nuevas por ahora.</p>
              )}
            </div>
          )}

          <button
            onClick={() => setCurrentView('profile')}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl border transition-all mb-3 text-left ${currentView === 'profile' ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200 shadow-sm hover:border-blue-300'
              }`}
          >
            <img
              src={user.avatar}
              alt="User"
              className="w-10 h-10 rounded-full object-cover border-2 border-slate-100"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-800 truncate">{user.name}</p>
              <div className="flex items-center gap-1">
                {isSuperAdmin ? <ShieldCheck className="w-3 h-3 text-blue-600" /> : <UserCircle className="w-3 h-3 text-slate-400" />}
                <p className="text-[10px] text-slate-500 font-black uppercase tracking-tighter truncate">{user.role}</p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl text-sm font-bold transition-all group"
          >
            <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full min-w-0">
        <div className="h-16 border-b border-slate-200 bg-white flex items-center px-4 md:hidden">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
          >
            <Menu className="w-6 h-6" />
          </button>
          <span className="ml-4 font-bold text-slate-800 uppercase tracking-widest text-sm">{currentView}</span>
          {alertsCount > 0 && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
              {alertsCount}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-hidden relative">
          {currentView === 'inbox' && <Inbox currentUser={user} />}
          {currentView === 'dashboard' && <Dashboard currentUser={user} />}
          {currentView === 'reseller' && (isSuperAdmin ? (
            <ResellerPortal
              tenants={dbTenants}
              onUpdateTenants={updateTenants}
              users={dbUsers}
              onUpdateUsers={updateUsers}
              platformLogo={platformLogo}
              onUpdatePlatformLogo={updatePlatformLogo}
            />
          ) : <Dashboard />)}
          {currentView === 'agents' && <AiAgents currentUser={user} />}
          {currentView === 'settings' && (
            <IntegrationSettings
              currentUser={user}
              onNavigateDocs={() => setCurrentView('documentation')}
              currentTenant={currentTenant}
              onUpdateTenant={(t) => updateTenants(dbTenants.map(item => item.id === t.id ? t : item))}
            />
          )}
          {currentView === 'contacts' && (
            <Contacts
              currentUser={user}
              onGoInbox={() => setCurrentView('inbox')}
              onOverdueTasksChange={setOverdueTasksCount}
            />
          )}
          {currentView === 'campaigns' && <Campaigns />}
          {currentView === 'billing' && <Billing />}
          {currentView === 'documentation' && <Documentation />}
          {currentView === 'team' && (
            <TeamManagement
              currentUser={user}
              users={dbUsers}
              onUpdateUsers={updateUsers}
            />
          )}
          {currentView === 'profile' && (
            <Profile
              user={user}
              onUpdateUser={(updated) => updateUsers(dbUsers.map(u => u.id === updated.id ? updated : u))}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
