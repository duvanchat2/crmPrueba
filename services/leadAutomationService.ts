import { Contact, LeadStage } from '../types';

const stageLabel: Record<LeadStage, string> = {
  new: 'nuevo',
  contacted: 'contactado',
  qualified: 'calificado',
  proposal: 'propuesta enviada',
  closed_won: 'cerrado ganado',
  closed_lost: 'cerrado perdido',
};

export function getFollowUpSuggestion(contact: Contact): string {
  const stage = contact.leadStage || 'new';
  const name = contact.name.split(' ')[0] || contact.name;

  const templates: Record<LeadStage, string> = {
    new: `Hola ${name}, ¿cómo estás? 👋 Te escribo para compartirte más info y ver si te interesa avanzar con una demo rápida de 15 min esta semana.`,
    contacted: `Hola ${name}, retomo este hilo 😊 ¿te quedó alguna duda sobre la propuesta? Si quieres, te preparo una opción ajustada a tu caso.`,
    qualified: `Hola ${name}, como ya revisamos tu caso, te propongo avanzar con los próximos pasos para implementar. ¿Te va bien hoy o mañana para coordinar?`,
    proposal: `Hola ${name}, ¿pudiste revisar la propuesta? 🙌 Si quieres, hoy mismo hacemos una llamada corta y te respondo todo para avanzar.`,
    closed_won: `Hola ${name}, gracias por confiar en nosotros 💙 ¿te parece si coordinamos onboarding y objetivos de los primeros 7 días?`,
    closed_lost: `Hola ${name}, paso a saludar 👋 Si más adelante retoman el proyecto, encantados de ayudarte. ¿Quieres que te comparta una versión resumida para tenerla a mano?`,
  };

  return templates[stage];
}

export function isFollowUpDue(contact: Contact): boolean {
  const stage = contact.leadStage || 'new';
  if (stage === 'closed_won' || stage === 'closed_lost') return false;
  if (!contact.lastContactAt) return true;

  const last = new Date(contact.lastContactAt).getTime();
  const now = Date.now();
  const days = (now - last) / (1000 * 60 * 60 * 24);

  if (stage === 'new') return days >= 1;
  if (stage === 'contacted') return days >= 2;
  if (stage === 'qualified' || stage === 'proposal') return days >= 3;
  return false;
}

export function stageToLabel(stage?: LeadStage): string {
  return stageLabel[stage || 'new'];
}
