import React from 'react';
import { Check } from 'lucide-react';
import type { BatchStage } from '../lib/programClient';

const STEPS: { stage: BatchStage; label: string; shortLabel: string }[] = [
  { stage: 'Created', label: 'Batch Logged', shortLabel: '1. Logged' },
  { stage: 'Verified', label: 'Quality Confirmed', shortLabel: '2. Checked' },
  { stage: 'EscrowFunded', label: 'Payment Locked', shortLabel: '3. Locked' },
  { stage: 'DeliveryAttested', label: 'Delivery Confirmed', shortLabel: '4. Arrived' },
  { stage: 'Paid', label: 'Farmer Paid', shortLabel: '5. Paid' },
];

export function stageToStepNumber(stage: BatchStage): number {
  const idx = STEPS.findIndex((s) => s.stage === stage);
  return idx === -1 ? 1 : idx + 1;
}

interface BatchProgressBarProps {
  stage: BatchStage;
  disputed?: boolean;
}

export const BatchProgressBar: React.FC<BatchProgressBarProps> = ({ stage, disputed }) => {
  const currentStep = stageToStepNumber(stage);

  return (
    <div className="space-y-2.5" aria-label="Batch progress">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Step {currentStep} of 5: {STEPS[currentStep - 1]?.label}
        </span>
        {disputed && (
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-md bg-red-100 text-red-800 border border-red-200">
            Disputed — Admin Review
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {STEPS.map((step, index) => {
          const stepNum = index + 1;
          const completed = stepNum < currentStep || (stage === 'Paid' && stepNum === 5);
          const active = stepNum === currentStep && stage !== 'Paid';

          return (
            <div key={step.stage} className="space-y-1.5">
              <div
                className={`h-2 rounded-full transition-colors ${
                  disputed && active
                    ? 'bg-red-600'
                    : completed
                    ? 'bg-emerald-600'
                    : active
                    ? 'bg-amber-500'
                    : 'bg-slate-200'
                }`}
              />
              <div className="flex items-center gap-1">
                {completed && (
                  <Check className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />
                )}
                <span
                  className={`text-[11px] leading-tight font-medium truncate ${
                    disputed && active
                      ? 'text-red-700 font-semibold'
                      : completed
                      ? 'text-emerald-800'
                      : active
                      ? 'text-slate-900 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {step.shortLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
