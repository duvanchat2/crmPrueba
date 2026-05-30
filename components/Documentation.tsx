import React, { useState } from 'react';
import {
  Book,
  ChevronRight,
  ExternalLink,
  Copy,
  Check,
  Globe,
  Lock,
  MessageCircle,
  Code,
  Zap,
  Info,
  X,
  Key
} from 'lucide-react';

const Documentation = () => {
  const [activeTab, setActiveTab] = useState<'kapso' | 'cloud'>('kapso');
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
            Centro de Documentación
          </h1>
          <p className="text-slate-500 mt-2 font-medium">Todo lo que necesitas saber para conectar tus canales de WhatsApp.</p>
        </div>

        {/* Tab Switcher */}
        <div className="flex p-1 bg-slate-200/50 rounded-2xl mb-8 w-fit">
          <button
            onClick={() => setActiveTab('kapso')}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'kapso' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Zap className="w-4 h-4" /> Kapso (Recomendado)
          </button>
          <button
            onClick={() => setActiveTab('cloud')}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'cloud' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Globe className="w-4 h-4" /> Cloud API (Avanzado)
          </button>
        </div>

        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">

          {activeTab === 'kapso' ? (
            <section className="space-y-8">
              <div className="bg-blue-600 rounded-[32px] p-8 text-white shadow-xl shadow-blue-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2">Kapso WhatsApp Proxy</h2>
                  <p className="opacity-90 max-w-2xl text-sm font-medium">La forma más rápida de conectar WhatsApp. Kapso actúa como proxy hacia la Cloud API de Meta, simplificando la autenticación y el setup a solo 2 minutos.</p>
                  <div className="flex gap-4 mt-6">
                    <a href="https://kapso.ai" target="_blank" className="bg-white text-blue-600 px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2">
                      Ir a Kapso <ExternalLink className="w-3 h-3" />
                    </a>
                    <a href="https://docs.kapso.ai" target="_blank" className="bg-white/20 text-white px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2">
                      Documentación <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                  <ChevronRight className="w-5 h-5 text-blue-600" />
                  Paso 1: Obtener API Key
                </h3>
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm space-y-4">
                  <ul className="space-y-4">
                    <li className="flex gap-4">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-[10px] flex-shrink-0 mt-1">1</div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Regístrate en Kapso</p>
                        <p className="text-xs text-slate-500 leading-relaxed">Ve a kapso.ai, crea una cuenta y accede a tu dashboard.</p>
                      </div>
                    </li>
                    <li className="flex gap-4">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-[10px] flex-shrink-0 mt-1">2</div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Copia tu API Key</p>
                        <p className="text-xs text-slate-500 leading-relaxed">En el dashboard de Kapso encontrarás tu API Key (formato <code className="bg-slate-100 px-1 rounded font-bold">kps_...</code>). Cópiala y pégala en la sección de Configuración Técnica.</p>
                      </div>
                    </li>
                    <li className="flex gap-4">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-[10px] flex-shrink-0 mt-1">3</div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Obtén tu Phone Number ID</p>
                        <p className="text-xs text-slate-500 leading-relaxed">Kapso puede provisionar un número de WhatsApp o puedes usar el tuyo propio desde Meta. El Phone Number ID aparece en tu dashboard de Kapso.</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                  <ChevronRight className="w-5 h-5 text-blue-600" />
                  Paso 2: Configurar Webhook
                </h3>
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
                  <p className="text-xs text-slate-500 mb-4 font-medium italic">Configura la URL de Callback en Kapso para recibir mensajes entrantes:</p>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Webhook URL</p>
                    <div className="flex items-center gap-2">
                      <code className="text-blue-600 font-mono text-xs flex-1 truncate">https://api.iadscrm.com/v1/webhooks/whatsapp</code>
                      <button onClick={() => handleCopy("https://api.iadscrm.com/v1/webhooks/whatsapp", "endp1")} className="p-2 bg-white border border-slate-200 rounded-lg shadow-sm">
                        <Copy className="w-3 h-3 text-slate-400" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-6">
                    <p className="text-sm font-bold text-slate-800 mb-2">Ejemplo de integración con Kapso SDK</p>
                    <CodeBlock
                      id="cb-kapso"
                      language="typescript"
                      code={`import { WhatsAppClient } from "@kapso/whatsapp-cloud-api";

const client = new WhatsAppClient({
  baseUrl: "https://api.kapso.ai/meta/whatsapp",
  kapsoApiKey: process.env.KAPSO_API_KEY,
});

// Enviar mensaje
await client.messages.sendText({
  phoneNumberId: "<PHONE_NUMBER_ID>",
  to: "+521234567890",
  body: "Hola desde IADS CRM!",
});`}
                    />
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="space-y-8">
              <div className="bg-slate-700 rounded-[32px] p-8 text-white shadow-xl shadow-slate-200 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                <div className="relative z-10">
                  <h2 className="text-2xl font-black mb-2">WhatsApp Cloud API (Directo)</h2>
                  <p className="opacity-90 max-w-2xl text-sm font-medium">Referencia avanzada para usuarios que quieren entender la API de Meta directamente. Kapso usa esta API internamente.</p>
                  <div className="flex gap-4 mt-6">
                    <a href="https://developers.facebook.com" target="_blank" className="bg-white text-slate-700 px-4 py-2 rounded-xl text-xs font-black uppercase flex items-center gap-2">
                      Meta Developers <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                  <ChevronRight className="w-5 h-5 text-blue-600" />
                  Configuración en Meta
                </h3>
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm space-y-4">
                  <ul className="space-y-4">
                    <li className="flex gap-4">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-[10px] flex-shrink-0 mt-1">1</div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Crea una Aplicación Empresarial</p>
                        <p className="text-xs text-slate-500 leading-relaxed">Entra a Meta for Developers, "Mis Apps" &gt; "Crear App" y selecciona el tipo "Empresa".</p>
                      </div>
                    </li>
                    <li className="flex gap-4">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black text-[10px] flex-shrink-0 mt-1">2</div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">Agrega el producto WhatsApp</p>
                        <p className="text-xs text-slate-500 leading-relaxed">Busca "WhatsApp" en el panel lateral y agrégalo. Se te pedirá configurar o seleccionar un Meta Business Account.</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                  <ChevronRight className="w-5 h-5 text-blue-600" />
                  Webhook Verification
                </h3>
                <div className="bg-white border border-slate-100 rounded-[24px] p-6 shadow-sm">
                  <CodeBlock
                    id="cb1"
                    language="nodejs"
                    code={`// Verificación del webhook de Meta
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});`}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Common Section: Troubleshooting */}
          <section className="mt-16 pt-16 border-t border-slate-200">
            <div className="flex items-center gap-4 mb-8">
              <div className="p-3 bg-slate-900 text-white rounded-2xl">
                <Code className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800">Solución de Problemas</h3>
                <p className="text-xs text-slate-500 font-medium">Errores comunes y cómo resolverlos rápidamente.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 bg-white border border-slate-100 rounded-[24px] shadow-sm">
                <p className="font-black text-slate-800 text-sm mb-2 flex items-center gap-2">
                  <X className="w-4 h-4 text-red-500" /> No recibo mensajes
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">Verifica que tu webhook URL esté correctamente configurada en Kapso y que tu servidor tenga HTTPS activo.</p>
              </div>
              <div className="p-6 bg-white border border-slate-100 rounded-[24px] shadow-sm">
                <p className="font-black text-slate-800 text-sm mb-2 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-500" /> Error 401 Unauthorized
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">Verifica que tu Kapso API Key sea correcta y esté activa. Puedes regenerarla desde el dashboard de Kapso.</p>
              </div>
            </div>
          </section>

          <div className="bg-slate-900 rounded-[32px] p-10 text-center space-y-4">
            <MessageCircle className="w-12 h-12 text-blue-500 mx-auto" />
            <h3 className="text-xl font-black text-white">¿Necesitas soporte técnico avanzado?</h3>
            <p className="text-slate-400 text-sm max-w-md mx-auto">Nuestro equipo de ingeniería puede ayudarte con la configuración de WhatsApp vía Kapso.</p>
            <button className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-black text-sm hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20">
              Contactar a Soporte IADS
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Documentation;
