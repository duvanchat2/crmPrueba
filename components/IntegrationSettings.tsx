
import React, { useEffect, useState } from 'react';
import {
  Save,
  RefreshCw,
  Copy,
  CheckCircle,
  Lock,
  Globe,
  Smartphone,
  Palette,
  Image,
  ExternalLink,
  Wifi,
  Zap,
  ShieldCheck,
  Loader2,
  Key
} from 'lucide-react';
import { WhatsAppConfig, Tenant, User } from '../types';
import { hasSupabaseConfig } from '../services/supabaseClient';
import { listChannels, upsertChannel } from '../services/channelsService';

interface Props {
  onNavigateDocs?: () => void;
  currentTenant?: Tenant;
  onUpdateTenant?: (tenant: Tenant) => void;
  currentUser: User;
}

const IntegrationSettings: React.FC<Props> = ({ onNavigateDocs, currentTenant, onUpdateTenant, currentUser }) => {
  const [config, setConfig] = useState<WhatsAppConfig>({
    provider: 'kapso',
    kapsoApiKey: '',
    phoneNumberId: '',
    webhookUrl: 'https://api.iadscrm.com/v1/webhooks/whatsapp',
    verifyToken: 'iads_verification_token_secure_123',
    status: 'disconnected'
  });

  const [isEditing, setIsEditing] = useState(false);
  const [tempConfig, setTempConfig] = useState(config);
  const [tenantLogo, setTenantLogo] = useState(currentTenant?.logoUrl || '');
  const [copied, setCopied] = useState<string | null>(null);
  const [savedChannels, setSavedChannels] = useState<any[]>([]);
  const [embeddedStatus, setEmbeddedStatus] = useState<'idle'|'starting'|'done'|'error'>('idle');
  const [embeddedCode, setEmbeddedCode] = useState('');
  const [embeddedMessage, setEmbeddedMessage] = useState('');

  useEffect(() => {
    const loadChannels = async () => {
      if (!hasSupabaseConfig) return;
      try {
        const rows = await listChannels(currentUser);
        setSavedChannels(rows);
      } catch (e) {
        console.error('Error loading channels', e);
      }
    };
    loadChannels();
  }, [currentUser.id]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleSave = async () => {
    setConfig({ ...tempConfig, status: 'validating' });
    setIsEditing(false);

    const next = { ...tempConfig, status: 'connected' as const };
    setTimeout(async () => {
      setConfig(next);

      if (hasSupabaseConfig) {
        try {
          const saved = await upsertChannel(currentUser, {
            provider: 'whatsapp_kapso',
            name: 'WhatsApp Kapso',
            status: 'connected',
            config: {
              kapsoApiKey: next.kapsoApiKey,
              phoneNumberId: next.phoneNumberId,
              webhookUrl: next.webhookUrl,
              verifyToken: next.verifyToken,
            },
          });
          setSavedChannels((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
        } catch (e) {
          console.error('Error saving channel config', e);
        }
      }
    }, 1500);
  };

  const handleSaveBranding = () => {
    if (currentTenant && onUpdateTenant) {
      onUpdateTenant({ ...currentTenant, logoUrl: tenantLogo });
      alert("Marca de la agencia actualizada.");
    }
  };

  const handleStartEmbeddedSignup = async () => {
    setEmbeddedStatus('starting');
    setEmbeddedMessage('');
    try {
      const res = await fetch('/api/meta/oauth/exchange', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: embeddedCode }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || payload?.ok === false) {
        throw new Error(payload?.error || `HTTP ${res.status}`);
      }
      setEmbeddedStatus('done');
      setEmbeddedMessage(payload?.message || 'Exchange completado.');
    } catch (e: any) {
      console.error(e);
      setEmbeddedStatus('error');
      setEmbeddedMessage(e?.message || 'Falló exchange.');
    }
  };

  return (
    <div className="p-8 h-full overflow-y-auto max-w-5xl mx-auto space-y-8 bg-slate-50/30">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Configuración Técnica</h1>
          <p className="text-slate-500 font-medium">Gestiona tu conexión con WhatsApp vía Kapso y la identidad de tu plataforma.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm">
           <div className={`w-2 h-2 rounded-full ${config.status === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
           <span className="text-[10px] font-black uppercase text-slate-600 tracking-widest">{config.status}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 mb-2">WhatsApp Embedded Signup (PRO)</h3>
        <p className="text-xs text-slate-500 mb-3">Activa el flujo tipo respond.io para conectar Meta automáticamente.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-3">
          <input
            value={embeddedCode}
            onChange={(e) => setEmbeddedCode(e.target.value)}
            placeholder="Pega aquí el code devuelto por Meta"
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
          <button
            onClick={handleStartEmbeddedSignup}
            className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
          >
            Ejecutar exchange real
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-semibold ${embeddedStatus === 'done' ? 'text-emerald-600' : embeddedStatus === 'error' ? 'text-red-600' : 'text-slate-500'}`}>
            Estado: {embeddedStatus}
          </span>
          {embeddedMessage && <span className="text-[11px] text-slate-500">• {embeddedMessage}</span>}
        </div>
      </div>

      {savedChannels.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 mb-2">Canales creados</h3>
          <div className="space-y-1.5">
            {savedChannels.slice(0, 6).map((ch) => (
              <div key={ch.id} className="text-xs flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-2 py-1.5">
                <span className="font-semibold text-slate-700">{ch.name}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ch.status === 'connected' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{ch.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WHITELABEL SECTION */}
      {currentTenant && (
        <div className="bg-white rounded-[32px] border border-slate-200 shadow-sm overflow-hidden">
           <div className="p-6 border-b border-slate-100 bg-indigo-50/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-indigo-600" />
                <h2 className="font-bold text-slate-800 uppercase text-xs tracking-widest">Identidad de Marca (Whitelabel)</h2>
              </div>
           </div>
           <div className="p-8 flex flex-col md:flex-row gap-8 items-center">
              <div className="flex-shrink-0">
                 <div className="w-24 h-24 rounded-3xl bg-slate-50 border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden">
                    {tenantLogo ? (
                      <img src={tenantLogo} alt="Agency Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Image className="w-8 h-8 text-slate-300" />
                    )}
                 </div>
              </div>
              <div className="flex-1 space-y-4 w-full">
                 <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">URL del Logo (Admin & Agentes)</label>
                    <div className="flex gap-2">
                       <input
                         type="text"
                         value={tenantLogo}
                         onChange={(e) => setTenantLogo(e.target.value)}
                         placeholder="https://tuagencia.com/logo.png"
                         className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                       />
                       <button
                        onClick={handleSaveBranding}
                        className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-bold text-sm hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center gap-2"
                       >
                         <Save className="w-4 h-4" /> Aplicar
                       </button>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Technical Form */}
        <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-[32px] border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h2 className="font-bold text-slate-800 text-xs uppercase tracking-[0.2em] flex items-center gap-2">
                        <Key className="w-4 h-4 text-blue-600" />
                        Configuración de Kapso
                    </h2>
                    {!isEditing ? (
                        <button
                          onClick={() => { setIsEditing(true); setTempConfig(config); }}
                          className="text-xs text-blue-600 font-black uppercase hover:underline"
                        >
                          Editar Parámetros
                        </button>
                    ) : (
                        <div className="flex gap-4">
                            <button onClick={() => setIsEditing(false)} className="text-xs text-slate-400 font-bold uppercase">Cancelar</button>
                            <button onClick={handleSave} className="text-xs bg-blue-600 text-white px-4 py-1.5 rounded-xl font-bold uppercase shadow-md">Guardar</button>
                        </div>
                    )}
                </div>

                <div className="p-8 space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Kapso API Key</label>
                      <div className="relative">
                        <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input
                          type="password"
                          disabled={!isEditing}
                          value={isEditing ? tempConfig.kapsoApiKey : config.kapsoApiKey}
                          onChange={(e) => setTempConfig({...tempConfig, kapsoApiKey: e.target.value})}
                          placeholder="kps_..."
                          className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">Obtén tu API Key en kapso.ai</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Phone Number ID</label>
                      <input
                        type="text"
                        disabled={!isEditing}
                        value={isEditing ? tempConfig.phoneNumberId : config.phoneNumberId}
                        onChange={(e) => setTempConfig({...tempConfig, phoneNumberId: e.target.value})}
                        placeholder="647015955153740"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">ID del número de WhatsApp registrado en Meta o provisionado por Kapso</p>
                    </div>
                </div>
            </div>

            {/* WEBHOOK PANEL */}
            <div className="bg-slate-900 rounded-[32px] p-8 text-white space-y-6">
                <div className="flex items-center gap-3">
                   <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
                      <Zap className="w-5 h-5 text-white" />
                   </div>
                   <div>
                      <h3 className="font-black text-lg">Webhooks</h3>
                      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Configuración de Retorno</p>
                   </div>
                </div>

                <div className="space-y-4">
                   <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                      <div className="flex justify-between items-center mb-2">
                         <span className="text-[9px] font-black text-slate-500 uppercase">Webhook Callback URL</span>
                         <button onClick={() => handleCopy(config.webhookUrl, 'webhook')} className="text-blue-400 hover:text-blue-300">
                            {copied === 'webhook' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                         </button>
                      </div>
                      <code className="text-xs font-mono text-blue-200 break-all">{config.webhookUrl}</code>
                   </div>

                   <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                      <div className="flex justify-between items-center mb-2">
                         <span className="text-[9px] font-black text-slate-500 uppercase">Verify Token (Para Meta)</span>
                         <button onClick={() => handleCopy(config.verifyToken, 'token')} className="text-blue-400 hover:text-blue-300">
                            {copied === 'token' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                         </button>
                      </div>
                      <code className="text-xs font-mono text-blue-200">{config.verifyToken}</code>
                   </div>
                </div>

                <button
                  onClick={onNavigateDocs}
                  className="w-full py-3 bg-white/5 hover:bg-white/10 rounded-2xl border border-white/10 text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                   <ExternalLink className="w-4 h-4" /> Leer Documentación de Ayuda
                </button>
            </div>
        </div>

        {/* Status & Side Panel */}
        <div className="space-y-6">
            <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
                <h3 className="font-black text-slate-800 text-xs uppercase tracking-widest mb-6">Estado de Conexión</h3>

                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${config.status === 'connected' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                           <Wifi className="w-6 h-6" />
                        </div>
                        <div>
                            <p className="text-sm font-black text-slate-800">Canal {config.status === 'connected' ? 'Activo' : 'Offline'}</p>
                            <p className="text-[10px] text-slate-500 font-bold uppercase">Kapso WhatsApp Proxy</p>
                        </div>
                    </div>

                    <div className="pt-6 border-t border-slate-50">
                        <div className="p-6 bg-blue-50 rounded-[32px] border border-blue-100">
                            <ShieldCheck className="w-8 h-8 text-blue-600 mb-3" />
                            <p className="text-[10px] font-black text-blue-800 uppercase tracking-widest mb-2">Conexión vía Kapso</p>
                            <p className="text-[10px] text-blue-600 leading-relaxed font-medium">Kapso actúa como proxy hacia la WhatsApp Cloud API de Meta. Solo necesitas tu API Key y el Phone Number ID para conectar.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-[32px] border border-slate-200 p-8 shadow-sm">
               <h3 className="font-black text-slate-800 text-xs uppercase tracking-widest mb-4">Ayuda Rápida</h3>
               <ul className="space-y-4">
                  <li className="flex gap-3 items-start">
                     <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-[10px]">1</div>
                     <p className="text-[10px] text-slate-500 leading-relaxed"><span className="font-bold text-slate-700">Regístrate</span> en kapso.ai y obtén tu API Key</p>
                  </li>
                  <li className="flex gap-3 items-start">
                     <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-[10px]">2</div>
                     <p className="text-[10px] text-slate-500 leading-relaxed"><span className="font-bold text-slate-700">Pega</span> tu API Key y Phone Number ID arriba</p>
                  </li>
                  <li className="flex gap-3 items-start">
                     <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-[10px]">3</div>
                     <p className="text-[10px] text-slate-500 leading-relaxed"><span className="font-bold text-slate-700">Configura</span> el webhook URL en tu panel de Kapso</p>
                  </li>
               </ul>
            </div>
        </div>
      </div>
    </div>
  );
};

export default IntegrationSettings;
