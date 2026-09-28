import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { MembershipPlan } from '../../types';
import { api } from '../../services/api';
import { formatCurrency } from '../../utils/format';
import { CreatePlanModal } from '../../components/crm/CreatePlanModal';

export const MembershipsPage: React.FC = () => {
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);

  const fetchPlans = async () => {
    setIsLoading(true);
    try {
      const data = await api.get<MembershipPlan[]>('/plans');
      setPlans(data);
    } catch (err) {
      console.error('Failed to load plans', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleTogglePlanStatus = async (planId: string, currentStatus: boolean) => {
    try {
      await api.patch<MembershipPlan>(`/plans/${planId}`, {
        is_active: !currentStatus,
      });
      fetchPlans();
    } catch (err) {
      console.error('Failed to toggle plan status', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Membership Plans</h2>
          <p className="text-sm text-slate-400 mt-1">
            Configure subscription tiers, durations, pricing, and benefits
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={fetchPlans} title="Refresh Plans">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Create New Plan
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-xl">
          <CreditCard className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h4 className="text-base font-bold text-white">No membership plans created</h4>
          <p className="text-xs text-slate-500 mt-1">Create your first plan to start enrolling members.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`bg-slate-900 border rounded-xl p-6 flex flex-col justify-between hover:border-slate-700 transition-all shadow-lg ${
                plan.is_active ? 'border-slate-800' : 'border-slate-800/40 opacity-60'
              }`}
            >
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20">
                    {plan.duration_days} Days
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      plan.is_active
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {plan.is_active ? 'Active' : 'Archived'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white mt-3">{plan.name}</h3>
                {plan.description && (
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{plan.description}</p>
                )}
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white">
                    {formatCurrency(plan.base_price_paise)}
                  </span>
                  <span className="text-xs text-slate-400">/ term</span>
                </div>
                {plan.joining_fee_paise > 0 && (
                  <div className="text-xs text-slate-400 mt-1">
                    + {formatCurrency(plan.joining_fee_paise)} joining fee
                  </div>
                )}

                <div className="mt-5 space-y-2 border-t border-slate-800 pt-4">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Features</span>
                  {plan.benefits && plan.benefits.length > 0 ? (
                    plan.benefits.map((b, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-400 mt-0.5 flex-shrink-0" />
                        <span>{b}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 italic">Standard gym floor access</div>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTogglePlanStatus(plan.id, plan.is_active)}
                  className="w-full text-xs"
                >
                  {plan.is_active ? 'Deactivate Tier' : 'Activate Tier'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CreatePlanModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => fetchPlans()}
      />
    </div>
  );
};
