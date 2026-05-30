import React, { useState } from 'react';
import {
  Book,
  ChevronRight,
  Copy,
  Check,
  Lock,
  MessageCircle,
  Code,
  Zap,
  Info,
  X,
  Phone,
  Shield,
  CheckCircle,
  ArrowRight,
  HelpCircle
} from 'lucide-react';

const Documentation = () => {
  const [activeTab, setActiveTab] = useState<'quickstart' | 'webhook' | 'faq'>('quickstart');
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const CodeBlock = ({ code, id, language = 'javascript' }: { code: string; id: string; language?: string }) => (
    <div className="bg-slate-900 rounded-xl overflow-hidden my-4 relative group">
      <div className="flex justify-between items-center px-4 py-2 bg-slate-800/50 border-b border-slate-700">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{language}</span>
        <button
          onClick={() => handleCopy(code, id)}
          className="text-slate-400 hover:text-white transition-colors p-1"
        >
          {copied === id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-blue-100 overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );

  return (
    <div className="p-8 h-full overflow-y-auto bg-slate-50/30">
      <div className="max-w-4xl mx-auto">
        <div className="mb-10">
          <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-3">
            <Book className="w-8 h-8 text-blue-600" />
            Centro de Ayuda
          </h1>
          <p className="text-slate-500 mt-2 font-medium">Guía completa para conectar y usar WhatsApp en tu CRM.</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-slate-200/50 rounded-2xl mb-8 w-fit">
          <button
            onClick={() => setActiveTab('quickstart')}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'quickstart' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Zap className="w-4 h-4" /> Inicio Rápido
          </button>
          <button
            onClick={() => setActiveTab('webhook')}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'webhook' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Code className="w-4 h-4" /> Webhooks
          </button>
          <button
            onClick={() => setActiveTab('faq')}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'faq' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <HelpCircle className="w-4 h-4" /> Preguntas Frecuentes
          </button>
        </div>

        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">

          {activeTab === 'quickstart' && (
            <section className="space-y-8">
              <div className="bg-emerald-600 rounded-[32px] p-8 text-white shadow-xl shadow-emerald-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2">Conectar WhatsApp en 3 pasos</h2>
                  <p className="opacity-90 max-w-2xl text-sm font-medium">La conexión es automática. Solo necesitas una cuenta de Facebook Business y un número de teléfono disponible.</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm space-y-6">
                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-black text-sm flex-shrink-0">1</div>
                    <div>
                      <p className="font-black text-slate-800 text-sm mb-1">Ve a Configuración</p>
                      <p className="text-xs text-slate-500 leading-relaxed">Desde el menú lateral, haz clic en <strong>"Configuración"</strong>. Verás el asistente de conexión de WhatsApp.</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-black text-sm flex-shrink-0">2</div>
                    <div>
                      <p className="font-black text-slate-800 text-sm mb-1">Haz clic en "Conectar WhatsApp"</p>
                      <p className="text-xs text-slate-500 leading-relaxed">Se abrirá una ventana emergente de Meta donde deberás:</p>
                      <ul className="mt-2 space-y-2">
                        <li className="flex items-start gap-2">
                          <ArrowRight className="w-3 h-3 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-slate-500">Iniciar sesión con tu cuenta de Facebook</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <ArrowRight className="w-3 h-3 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-slate-500">Seleccionar o crear tu cuenta de WhatsApp Business</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <ArrowRight className="w-3 h-3 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-slate-500">Registrar el número de teléfono (recibirás un código de verificación)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <ArrowRight className="w-3 h-3 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <span className="text-xs text-slate-500">Autorizar los permisos para enviar y recibir mensajes</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-black text-sm flex-shrink-0">3</div>
                    <div>
                      <p className="font-black text-slate-800 text-sm mb-1">Listo</p>
                      <p className="text-xs text-slate-500 leading-relaxed">La conexión se configura automáticamente. Los mensajes entrantes aparecerán en tu <strong>Inbox</strong> y podrás responder directamente desde la plataforma.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-amber-50 rounded-[24px] border border-amber-200 flex items-start gap-4">
                <Info className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-800 text-sm mb-1">Requisitos importantes</p>
                  <ul className="space-y-1 text-xs text-amber-700">
                    <li>• El número NO debe estar registrado en WhatsApp personal (o deberás migrarlo)</li>
                    <li>• Tu cuenta de Facebook Business debe estar verificada para enviar mensajes a más de 250 contactos/día</li>
                    <li>• Los mensajes enviados fuera de la ventana de 24 horas requieren usar plantillas aprobadas por Meta</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'webhook' && (
            <section className="space-y-8">
              <div className="bg-slate-800 rounded-[32px] p-8 text-white shadow-xl relative overflow-hidden">
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2">Configuración de Webhooks</h2>
                  <p className="opacity-90 max-w-2xl text-sm font-medium">Los webhooks se configuran automáticamente al conectar. Esta sección es de referencia técnica.</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
                  <h3 className="font-black text-slate-800 text-sm mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-600" /> Verificación del Webhook
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">Meta envía un GET para verificar tu servidor. Este proceso es automático en nuestra plataforma.</p>

                  <CodeBlock
                    id="cb-verify"
                    language="nodejs"
                    code={`// El servidor responde automáticamente al challenge de Meta
// GET /api/webhooks/meta?hub.mode=subscribe&hub.verify_token=TOKEN&hub.challenge=CHALLENGE

if (mode === 'subscribe' && token === VERIFY_TOKEN) {
  res.status(200).send(challenge);
}`}
                  />
                </div>

                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
                  <h3 className="font-black text-slate-800 text-sm mb-3 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-600" /> Recepción de Mensajes
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">Cuando un cliente envía un mensaje, Meta lo entrega a nuestro webhook y se procesa así:</p>

                  <CodeBlock
                    id="cb-receive"
                    language="nodejs"
                    code={`// POST /api/webhooks/meta
// Meta envía el payload con los mensajes entrantes

payload.entry.forEach(entry => {
  entry.changes.forEach(change => {
    // Mensajes nuevos
    change.value.messages?.forEach(msg => {
      // Se crea contacto si no existe
      // Se crea o actualiza conversación
      // Se guarda el mensaje en el Inbox
      // Se dispara auto-reply si hay agente AI activo
    });

    // Actualizaciones de estado (enviado, entregado, leído)
    change.value.statuses?.forEach(status => {
      // Se actualiza el estado del mensaje en la DB
    });
  });
});`}
                  />
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Webhook URL (configurada automáticamente)</p>
                  <div className="flex items-center gap-2">
                    <code className="text-blue-600 font-mono text-xs flex-1 truncate">https://api.iadscrm.com/v1/webhooks/whatsapp</code>
                    <button onClick={() => handleCopy("https://api.iadscrm.com/v1/webhooks/whatsapp", "endp1")} className="p-2 bg-white border border-slate-200 rounded-lg shadow-sm">
                      <Copy className="w-3 h-3 text-slate-400" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'faq' && (
            <section className="space-y-6">
              <div className="bg-blue-600 rounded-[32px] p-8 text-white shadow-xl shadow-blue-100 relative overflow-hidden">
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2">Preguntas Frecuentes</h2>
                  <p className="opacity-90 text-sm font-medium">Resolvemos las dudas más comunes sobre la integración de WhatsApp.</p>
                </div>
              </div>

              {[
                {
                  q: '¿Puedo usar mi número personal de WhatsApp?',
                  a: 'No directamente. WhatsApp Business API requiere un número que no esté registrado en WhatsApp personal. Si quieres usar tu número actual, deberás desvincularlo de WhatsApp primero. Recomendamos usar un número nuevo dedicado al negocio.',
                },
                {
                  q: '¿Cuánto cuesta enviar mensajes?',
                  a: 'Meta cobra por conversación, no por mensaje individual. Las primeras 1,000 conversaciones al mes son gratis. Después, el costo varía por país (aprox. $0.005 - $0.08 USD por conversación). Los mensajes dentro de una ventana de 24 horas no tienen costo adicional.',
                },
                {
                  q: '¿Qué es la ventana de 24 horas?',
                  a: 'Cuando un cliente te envía un mensaje, tienes 24 horas para responder libremente con cualquier tipo de mensaje. Después de 24 horas, solo puedes enviar mensajes usando plantillas pre-aprobadas por Meta.',
                },
                {
                  q: '¿Cómo funcionan las plantillas de mensajes?',
                  a: 'Las plantillas son mensajes pre-aprobados por Meta que puedes enviar fuera de la ventana de 24 horas. Se crean desde el panel de Meta Business y pueden incluir variables personalizables (nombre del cliente, número de orden, etc.).',
                },
                {
                  q: 'No recibo mensajes en mi Inbox',
                  a: 'Verifica que: 1) Tu canal aparece como "Conectado" en Configuración, 2) El webhook está correctamente configurado (se hace automáticamente), 3) Tu servidor tiene SSL/HTTPS activo. Si el problema persiste, reconecta tu número desde Configuración.',
                },
                {
                  q: '¿Puedo conectar múltiples números?',
                  a: 'Sí, cada tenant puede tener su propio número de WhatsApp conectado. Ve a Configuración y usa "Reconectar otro número" para añadir números adicionales.',
                },
                {
                  q: '¿Las respuestas automáticas del AI funcionan con WhatsApp?',
                  a: 'Sí. Cuando tienes un agente AI activo en el Inbox, los mensajes entrantes de WhatsApp disparan automáticamente una respuesta del agente. Puedes configurar el comportamiento de cada agente AI desde la sección de Agentes.',
                },
              ].map((item, i) => (
                <div key={i} className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
                  <p className="font-black text-slate-800 text-sm mb-2 flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    {item.q}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed pl-6">{item.a}</p>
                </div>
              ))}
            </section>
          )}

          <div className="bg-slate-900 rounded-[32px] p-10 text-center space-y-4">
            <MessageCircle className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-xl font-black text-white">¿No encuentras lo que buscas?</h3>
            <p className="text-slate-400 text-sm max-w-md mx-auto">Nuestro equipo de soporte técnico puede ayudarte con cualquier problema de configuración.</p>
            <button className="bg-emerald-600 text-white px-8 py-3 rounded-2xl font-black text-sm hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20">
              Contactar Soporte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Documentation;
