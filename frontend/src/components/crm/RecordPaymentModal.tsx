import React, { useState } from 'react';
import { X, Receipt, AlertCircle, IndianRupee } from 'lucide-react';
import { Button } from '../common/Button';
import { api } from '../../services/api';
import { Member, Payment } from '../../types';
import { formatCurrency } from '../../utils/format';

interface RecordPaymentModalProps {
  isOpen: boolean;
  member: Member;
  onClose: () => void;
  onSuccess: (payment: Payment) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  member,
  onClose,
  onSuccess,
}) => {
  const currentSub = member.active_subscription;
  const initialAmount = currentSub ? currentSub.outstanding_balance_paise / 100 : 0;

  const [amountRupees, setAmountRupees] = useState<number>(initialAmount);
  const [method, setMethod] = useState<'upi' | 'cash' | 'card' | 'bank_transfer'>('upi');
  const [reference, setReference] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amountRupees || amountRupees <= 0) {
      setError('Please enter a valid positive payment amount.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const payment = await api.post<Payment>('/payments', {
        member_id: member.id,
        subscription_id: currentSub?.id,
        amount_paise: Math.round(amountRupees * 100),
        payment_method: method,
        transaction_reference: reference || undefined,
        notes: notes || undefined,
      });

      onSuccess(payment);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Record Member Payment</h3>
              <p className="text-xs text-slate-400">
                {member.full_name} • <span className="font-mono text-brand-400">{member.member_code}</span>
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
          {currentSub && (
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs flex justify-between items-center">
              <span className="text-slate-400">Current Outstanding Balance:</span>
              <span className="text-amber-400 font-bold font-mono">
                {formatCurrency(currentSub.outstanding_balance_paise)}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Payment Amount (₹ INR) *
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                required
                min="1"
                value={amountRupees || ''}
                onChange={(e) => setAmountRupees(Number(e.target.value))}
                placeholder="e.g. 5000"
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white font-bold placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Payment Method *
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="upi">UPI (GPay / PhonePe / Paytm / QR)</option>
              <option value="card">Credit / Debit Card (POS)</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer / NEFT / IMPS</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Transaction / UPI Reference
            </label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. UPI-1234567890 or POS Ref"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional remarks"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Confirm Payment
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
