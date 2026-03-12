import React from 'react';
import { Contact, LeadStage } from '../types';
import { stageToLabel, isFollowUpDue } from '../services/leadAutomationService';
import { ArrowLeft, ArrowRight, Send } from 'lucide-react';

interface Props {
  contacts: Contact[];
  onStageChange: (contact: Contact, stage: LeadStage) => void;
  onSendFollowUp: (contact: Contact) => void;
}

const STAGES: LeadStage[] = ['new', 'contacted', 'qualified', 'proposal', 'closed_won', 'closed_lost'];

const PipelineBoard: React.FC<Props> = ({ contacts, onStageChange, onSendFollowUp }) => {
  const byStage = (stage: LeadStage) => contacts.filter((c) => (c.leadStage || 'new') === stage);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {STAGES.map((stage, idx) => {
        const items = byStage(stage);
        return (
          <div key={stage} className="bg-white border border-slate-200 rounded-xl p-3 min-h-[220px]">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-800">{stageToLabel(stage)}</h3>
              <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">{items.length}</span>
            </div>

            <div className="space-y-2">
              {items.length === 0 && <p className="text-xs text-slate-400">Sin contactos en esta etapa.</p>}

              {items.map((c) => (
                <div key={c.id} className="border border-slate-200 rounded-lg p-2 bg-slate-50">
                  <div className="font-semibold text-sm text-slate-800">{c.name}</div>
                  {c.company && <div className="text-xs text-slate-500">{c.company}</div>}
                  <div className="text-[11px] text-slate-500 mt-1">{c.phoneNumber}</div>

                  {isFollowUpDue(c) && <div className="text-[10px] text-amber-600 font-bold mt-1">Follow-up pendiente</div>}

                  <div className="flex items-center justify-between mt-2 gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        disabled={idx === 0}
                        onClick={() => idx > 0 && onStageChange(c, STAGES[idx - 1])}
                        className="p-1 rounded border border-slate-200 disabled:opacity-30"
                        title="Mover a etapa anterior"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        disabled={idx === STAGES.length - 1}
                        onClick={() => idx < STAGES.length - 1 && onStageChange(c, STAGES[idx + 1])}
                        className="p-1 rounded border border-slate-200 disabled:opacity-30"
                        title="Mover a etapa siguiente"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      onClick={() => onSendFollowUp(c)}
                      className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded bg-purple-100 text-purple-700 border border-purple-200"
                      title="Enviar follow-up"
                    >
                      <Send className="w-3 h-3" /> Follow-up
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default PipelineBoard;
