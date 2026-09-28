import React, { useState } from 'react';
import { X, CreditCard, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '../common/Button';
import { api } from '../../services/api';
import { Member, MembershipPlan, Subscription } from '../../types';
import { formatCurrency } from '../../utils/format';

interface PurchaseSubscriptionModalProps {
  isOpen: boolean;
  member: Member;
  plans: MembershipPlan[];
  onClose: () => void;
  onSuccess: (subscription: Subscription) => void;
}

export const PurchaseSubscriptionModal: React.FC<PurchaseSubscriptionModalProps> = ({
  isOpen,
  member,
  plans,
  onClose,
  onSuccess,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0]?.id || '');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [discountRupees, setDiscountRupees] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const originalPricePaise = selectedPlan ? selectedPlan.base_price_paise + selectedPlan.joining_fee_paise : 0;
  const discountPaise = Math.min(originalPricePaise, (discountRupees || 0) * 100);
  const finalPricePaise = originalPricePaise - discountPaise;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const sub = await api.post<Subscription>('/subscriptions', {
        member_id: member.id,
        plan_id: selectedPlan.id,
        start_date: startDate,
        discount_amount_paise: discountPaise,
        notes: notes || undefined,
      });

      onSuccess(sub);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to purchase subscription');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Enroll in Membership</h3>
              <p className="text-xs text-slate-400">
                Assigning plan to <span className="text-white font-medium">{member.full_name}</span> ({member.member_code})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center gap-2.5 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Select Membership Plan
            </label>
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.duration_days} Days) — {formatCurrency(p.base_price_paise)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Discount (₹ INR)
              </label>
              <input
                type="number"
                min="0"
                value={discountRupees || ''}
                onChange={(e) => setDiscountRupees(Number(e.target.value))}
                placeholder="0"
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Pricing Preview Box */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Base Plan Price:</span>
              <span className="text-white font-medium">{formatCurrency(selectedPlan?.base_price_paise || 0)}</span>
            </div>
            {selectedPlan?.joining_fee_paise > 0 && (
              <div className="flex justify-between text-slate-400">
                <span>Joining Fee:</span>
                <span className="text-white font-medium">{formatCurrency(selectedPlan.joining_fee_paise)}</span>
              </div>
            )}
            {discountPaise > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Applied Discount:</span>
                <span>− {formatCurrency(discountPaise)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-800 flex justify-between text-sm font-bold text-white">
              <span>Payable Total:</span>
              <span className="text-brand-400 text-base">{formatCurrency(finalPricePaise)}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Internal Notes / Special Approval
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Seasonal promotional discount applied"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Confirm & Generate Invoice
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
