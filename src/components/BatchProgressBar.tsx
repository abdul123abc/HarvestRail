import React from 'react';
import { Check } from 'lucide-react';
import type { BatchStage } from '../lib/programClient';

const STEPS: { stage: BatchStage; label: string; shortLabel: string; mobileLabel: string }[] = [
  { stage: 'Created', label: 'Batch logged', shortLabel: '1. Logged', mobileLabel: '1. Log' },
  { stage: 'Verified', label: 'Quality confirmed', shortLabel: '2. Quality', mobileLabel: '2. Check' },
  { stage: 'EscrowFunded', label: 'SOL locked in escrow vault', shortLabel: '3. Escrow', mobileLabel: '3. Lock' },
  { stage: 'DeliveryAttested', label: 'Delivery confirmed', shortLabel: '4. Delivery', mobileLabel: '4. Arrive' },
  { stage: 'Paid', label: 'Cooperative paid', shortLabel: '5. Paid', mobileLabel: '5. Paid' },
];

export function stageToStepNumber(stage: BatchStage): number {
  const idx = STEPS.findIndex((s) => s.stage === stage);
  return idx === -1 ? 1 : idx + 1;
}

export function stageToPlainLabel(stage: BatchStage): string {
  return STEPS.find((s) => s.stage === stage)?.label ?? 'Batch logged';
}

interface BatchProgressBarProps {
  stage: BatchStage;
  disputed?: boolean;
  hasBatch?: boolean;
}

export const BatchProgressBar: React.FC<BatchProgressBarProps> = ({
  stage,
  disputed,
  hasBatch = true,
}) => {
  const currentStep = hasBatch ? stageToStepNumber(stage) : 1;

  return (
    <section
      aria-label="5-step batch progress"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {hasBatch
            ? `Step ${currentStep} of 5: ${STEPS[currentStep - 1]?.label}`
            : 'Step 1 of 5: Waiting for first batch'}
        </p>
        {disputed && (
          <span className="px-2 py-1 text-xs font-semibold rounded-md bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800">
            Disputed — Admin review
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 sm:gap-4">
        {STEPS.map((step, index) => {
          const stepNum = index + 1;
          const completed =
            hasBatch && (stepNum < currentStep || (stage === 'Paid' && stepNum === 5));
          const active = !hasBatch ? stepNum === 1 : stepNum === currentStep && stage !== 'Paid';

          return (
            <div key={step.stage} className="min-w-0 space-y-2">
              <div
                className={`h-2 rounded-full transition-all duration-300 ${
                  completed || active ? 'hr-progress-bar ' : ''
                }${
                  disputed && active
                    ? 'bg-red-600 dark:bg-red-500'
                    : completed
                    ? 'bg-emerald-700 dark:bg-emerald-500'
                    : active
                    ? 'bg-emerald-500 dark:bg-emerald-400'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
              <div className="flex items-center gap-2 min-w-0">
                {completed && (
                  <Check
                    className="hr-pop w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 hidden sm:block"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`text-xs leading-tight whitespace-nowrap ${
                    disputed && active
                      ? 'text-red-700 dark:text-red-400 font-semibold'
                      : completed
                      ? 'text-emerald-800 dark:text-emerald-300 font-semibold'
                      : active
                      ? 'text-slate-900 dark:text-slate-100 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  <span className="sm:hidden">{step.mobileLabel}</span>
                  <span className="hidden sm:inline">{step.shortLabel}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
