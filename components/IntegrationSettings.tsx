
import React, { useEffect, useState } from 'react';
import {
  Save,
  Copy,
  CheckCircle,
  Palette,
  Image,
  ExternalLink,
  Wifi,
  Zap,
  ShieldCheck,
  Loader2,
  Key,
  MessageSquare,
  Phone,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import { WhatsAppConfig, Tenant, User } from '../types';
import { hasSupabaseConfig } from '../services/supabaseClient';
import { listChannels, upsertChannel } from '../services/channelsService';

declare global {
  interface Window {
    FB?: {
      init: (params: any) => void;
      login: (callback: (response: any) => void, params: any) => void;
      getLoginStatus: (callback: (response: any) => void) => void;
    };
    fbAsyncInit?: () => void;
  }
}

interface Props {
  onNavigateDocs?: () => void;
  currentTenant?: Tenant;
  onUpdateTenant?: (tenant: Tenant) => void;
  currentUser: User;
}

const META_APP_ID = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_META_APP_ID) || '';

const IntegrationSettings: React.FC<Props> = ({ onNavigateDocs, currentTenant, onUpdateTenant, currentUser }) => {
  const [config, setConfig] = useState<WhatsAppConfig>({
    provider: 'kapso',
    kapsoApiKey: '',
    phoneNumberId: '',
    webhookUrl: 'https://api.iadscrm.com/v1/webhooks/whatsapp',
    verifyToken: 'iads_verification_token_secure_123',
    status: 'disconnected'
  });

  const [tenantLogo, setTenantLogo] = useState(currentTenant?.logoUrl || '');
  const [copied, setCopied] = useState<string | null>(null);
  const [savedChannels, setSavedChannels] = useState<any[]>([]);
  const [connectStatus, setConnectStatus] = useState<'idle' | 'connecting' | 'exchanging' | 'saving' | 'done' | 'error'>('idle');
  const [connectMessage, setConnectMessage] = useState('');
  const [connectedPhone, setConnectedPhone] = useState('');
  const [connectedBusiness, setConnectedBusiness] = useState('');
  const [fbReady, setFbReady] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    const loadChannels = async () => {
      if (!hasSupabaseConfig) return;
      try {
        const rows = await listChannels(currentUser);
        setSavedChannels(rows);
        const whatsappChannel = rows.find(ch => ch.provider === 'whatsapp_cloud' || ch.provider === 'whatsapp_kapso');
        if (whatsappChannel?.status === 'connected') {
          setConfig(prev => ({ ...prev, status: 'connected', phoneNumberId: whatsappChannel.config?.phoneNumberId || '' }));
          setConnectedPhone(whatsappChannel.config?.displayPhoneNumber || whatsappChannel.config?.phoneNumberId || '');
          setConnectedBusiness(whatsappChannel.config?.businessName || '');
          setStep(3);
        }
      } catch (e) {
        console.error('Error loading channels', e);
      }
    };
    loadChannels();
  }, [currentUser.id]);

  useEffect(() => {
    const initFB = () => {
      if (window.FB) {
        window.FB.init({
          appId: META_APP_ID,
          cookie: true,
          xfbml: false,
          version: 'v22.0',
        });
        setFbReady(true);
      }
    };

    if (window.FB) {
      initFB();
    } else {
      window.fbAsyncInit = initFB;
    }
  }, []);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleConnectWhatsApp = () => {
    setConnectStatus('connecting');
    setConnectMessage('Abriendo ventana de autorización de Meta...');

    if (!window.FB || !fbReady) {
      setConnectStatus('error');
      setConnectMessage('Facebook SDK no está disponible. Verifica que VITE_META_APP_ID esté configurado y recarga la página.');
      return;
    }

    window.FB.login(
      async (response: any) => {
        if (response.authResponse?.code) {
          setConnectStatus('exchanging');
          setConnectMessage('Intercambiando credenciales con Meta...');

          try {
            const res = await fetch('/api/meta/oauth/exchange', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: response.authResponse.code }),
            });
            const payload = await res.json().catch(() => ({}));

            if (!res.ok || payload?.ok === false) {
              throw new Error(payload?.error || `Error HTTP ${res.status}`);
            }

            setConnectStatus('saving');
            setConnectMessage('Guardando configuración del canal...');

            const phoneNumberId = payload?.phoneNumberId || payload?.raw?.id || '';
            const businessName = payload?.raw?.name || 'WhatsApp Business';
            const displayPhone = payload?.displayPhoneNumber || '';

            if (hasSupabaseConfig) {
              try {
                const saved = await upsertChannel(currentUser, {
                  provider: 'whatsapp_cloud',
                  name: 'WhatsApp Business',
                  status: 'connected',
                  config: {
                    phoneNumberId,
                    businessName,
                    displayPhoneNumber: displayPhone,
                    tokenLast4: payload?.tokenLast4 || '',
                    webhookUrl: config.webhookUrl,
                    verifyToken: config.verifyToken,
                  },
                });
                setSavedChannels(prev => [saved, ...prev.filter(c => c.id !== saved.id)]);
              } catch (e) {
                console.error('Error saving channel', e);
              }
            }

            setConfig(prev => ({ ...prev, status: 'connected', phoneNumberId }));
            setConnectedPhone(displayPhone || phoneNumberId);
            setConnectedBusiness(businessName);
            setConnectStatus('done');
            setConnectMessage('WhatsApp conectado exitosamente.');
            setStep(3);
          } catch (e: any) {
            setConnectStatus('error');
            setConnectMessage(e?.message || 'Error al intercambiar credenciales.');
          }
        } else if (response.authResponse?.accessToken) {
          setConnectStatus('error');
          setConnectMessage('Se recibió un token directo en lugar de un código. Verifica la configuración de tu Meta App.');
        } else {
          setConnectStatus('error');
          setConnectMessage('Conexión cancelada por el usuario.');
        }
      },
      {
        config_id: META_APP_ID,
        response_type: 'code',
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: '',
          sessionInfoVersion: '3',
        },
      }
    );
  };

  const handleSaveBranding = () => {
    if (currentTenant && onUpdateTenant) {
      onUpdateTenant({ ...currentTenant, logoUrl: tenantLogo });
      alert("Marca de la agencia actualizada.");
    }
  };

  const statusColor = connectStatus === 'done' ? 'text-emerald-600' :
    connectStatus === 'error' ? 'text-red-600' :
    connectStatus === 'idle' ? 'text-slate-400' : 'text-blue-600';

  return (
    <div className="p-8 h-full overflow-y-auto max-w-5xl mx-auto space-y-8 bg-slate-50/30">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">Configuración de WhatsApp</h1>
          <p className="text-slate-500 font-medium">Conecta tu número de WhatsApp Business en minutos.</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm">
           <div className={`w-2 h-2 rounded-full ${config.status === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
           <span className="text-[10px] font-black uppercase text-slate-600 tracking-widest">{config.status === 'connected' ? 'Conectado' : 'Desconectado'}</span>
        </div>
      </div>

      {/* CONNECTION WIZARD */}
      <div className="bg-white rounded-[32px] border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-emerald-50 to-blue-50">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-200">
              <MessageSquare className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-black text-slate-800 text-lg">Conexión WhatsApp Business</h2>
              <p className="text-xs text-slate-500">Conecta tu número oficial de WhatsApp Business API</p>
            </div>
          </div>
        </div>

        {/* Steps indicator */}
        <div className="px-8 pt-6">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((s) => (
              <React.Fragment key={s}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                  step >= s ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-400'
                }`}>
                  {step > s ? <CheckCircle className="w-4 h-4" /> : s}
                </div>
                {s < 3 && <div className={`flex-1 h-0.5 ${step > s ? 'bg-emerald-600' : 'bg-slate-200'}`} />}
              </React.Fragment>
            ))}
          </div>
          <div className="flex justify-between mt-2 px-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase">Preparar</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Conectar</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Listo</span>
          </div>
        </div>

        <div className="p-8">
          {step === 1 && (
            <div className="space-y-6">
              <div className="p-6 bg-blue-50 rounded-2xl border border-blue-100">
                <h3 className="font-black text-blue-800 text-sm mb-3">Antes de conectar, asegúrate de tener:</h3>
                <ul className="space-y-3">
                  <li className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-blue-700">Una cuenta de <strong>Facebook Business</strong> verificada</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-blue-700">Un <strong>número de teléfono</strong> que no esté registrado en WhatsApp personal</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span className="text-xs text-blue-700">Acceso para <strong>recibir SMS o llamada</strong> en ese número (para verificación)</span>
                  </li>
                </ul>
              </div>

              <button
                onClick={() => setStep(2)}
                className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-all flex items-center justify-center gap-2"
              >
                Continuar <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="text-center space-y-4">
                <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center mx-auto">
                  <Phone className="w-10 h-10 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-lg">Conectar con Meta</h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
                    Se abrirá una ventana de Meta donde podrás autorizar tu cuenta de WhatsApp Business. Todo el proceso toma menos de 2 minutos.
                  </p>
                </div>
              </div>

              {connectStatus !== 'idle' && (
                <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  connectStatus === 'error' ? 'bg-red-50 border-red-200' :
                  connectStatus === 'done' ? 'bg-emerald-50 border-emerald-200' :
                  'bg-blue-50 border-blue-200'
                }`}>
                  {connectStatus === 'error' ? (
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  ) : connectStatus === 'done' ? (
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <Loader2 className="w-5 h-5 text-blue-600 animate-spin flex-shrink-0" />
                  )}
                  <span className={`text-xs font-semibold ${statusColor}`}>{connectMessage}</span>
                </div>
              )}

              <button
                onClick={handleConnectWhatsApp}
                disabled={connectStatus === 'connecting' || connectStatus === 'exchanging' || connectStatus === 'saving'}
                className="w-full py-4 bg-[#1877F2] text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-100 hover:bg-[#166FE5] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {connectStatus === 'connecting' || connectStatus === 'exchanging' || connectStatus === 'saving' ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Conectando...</>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492a.75.75 0 00.917.918l4.458-1.495A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.24 0-4.326-.738-6.013-1.983l-.42-.311-2.65.888.889-2.65-.311-.42A9.935 9.935 0 012 12C2 6.486 6.486 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
                    </svg>
                    Conectar WhatsApp
                  </>
                )}
              </button>

              {connectStatus === 'error' && (
                <button
                  onClick={() => { setConnectStatus('idle'); setConnectMessage(''); }}
                  className="w-full py-3 bg-slate-100 text-slate-600 rounded-2xl text-xs font-bold uppercase tracking-widest"
                >
                  Intentar de nuevo
                </button>
              )}

              <button
                onClick={() => setStep(1)}
                className="w-full py-2 text-slate-400 text-xs font-bold uppercase tracking-widest"
              >
                Volver
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="text-center space-y-3">
                <div className="w-20 h-20 bg-emerald-100 rounded-3xl flex items-center justify-center mx-auto">
                  <CheckCircle className="w-10 h-10 text-emerald-600" />
                </div>
                <h3 className="font-black text-slate-800 text-lg">WhatsApp Conectado</h3>
                <p className="text-sm text-slate-500">Tu canal de WhatsApp está activo y listo para recibir mensajes.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectedBusiness && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Cuenta Business</p>
                    <p className="text-sm font-bold text-slate-800">{connectedBusiness}</p>
                  </div>
                )}
                {connectedPhone && (
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Número</p>
                    <p className="text-sm font-bold text-slate-800 font-mono">{connectedPhone}</p>
                  </div>
                )}
              </div>

              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center gap-3">
                <Wifi className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-700">Los mensajes entrantes aparecerán automáticamente en tu Inbox.</span>
              </div>

              <button
                onClick={() => { setStep(2); setConnectStatus('idle'); setConnectMessage(''); }}
                className="w-full py-3 bg-slate-100 text-slate-600 rounded-2xl text-xs font-bold uppercase tracking-widest"
              >
                Reconectar otro número
              </button>
            </div>
          )}
        </div>
      </div>

      {/* WEBHOOK CONFIG */}
      <div className="bg-slate-900 rounded-[32px] p-8 text-white space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-black text-lg">Webhooks</h3>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Recepción de mensajes entrantes</p>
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
              <span className="text-[9px] font-black text-slate-500 uppercase">Verify Token</span>
              <button onClick={() => handleCopy(config.verifyToken, 'token')} className="text-blue-400 hover:text-blue-300">
                {copied === 'token' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <code className="text-xs font-mono text-blue-200">{config.verifyToken}</code>
          </div>
        </div>

        <p className="text-[10px] text-slate-500">Estos valores se configuran automáticamente al conectar. Si necesitas configurarlos manualmente, cópialos y pégalos en tu panel de Meta Business.</p>
      </div>

      {savedChannels.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 mb-2">Canales activos</h3>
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
    </div>
  );
};

export default IntegrationSettings;
