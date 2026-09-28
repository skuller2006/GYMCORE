import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  CreditCard,
  Dumbbell,
  Receipt,
  Clock,
  Activity,
  Phone,
  Mail,
  Calendar,
  AlertTriangle,
  Plus,
  Shield,
  FileText,
} from 'lucide-react';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { Member, Subscription, Payment, Invoice } from '../../types';
import { api } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/format';

interface MemberProfileModalProps {
  isOpen: boolean;
  memberId: string | null;
  onClose: () => void;
  onOpenSubscription: (member: Member) => void;
  onOpenPayment: (member: Member) => void;
  onViewInvoice: (invoiceId: string) => void;
}

export const MemberProfileModal: React.FC<MemberProfileModalProps> = ({
  isOpen,
  memberId,
  onClose,
  onOpenSubscription,
  onOpenPayment,
  onViewInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'memberships' | 'workouts' | 'progress' | 'payments' | 'timeline'
  >('overview');
  const [member, setMember] = useState<Member | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && memberId) {
      loadMemberDetails(memberId);
    }
  }, [isOpen, memberId]);

  const loadMemberDetails = async (id: string) => {
    setIsLoading(true);
    try {
      const [m, t, p, inv] = await Promise.all([
        api.get<Member>(`/members/${id}`),
        api.get<any[]>(`/members/${id}/timeline`),
        api.get<{ items: Payment[] }>(`/payments?member_id=${id}`),
        api.get<{ items: Invoice[] }>(`/payments/invoices?member_id=${id}`),
      ]);
      setMember(m);
      setTimeline(t || []);
      setPayments(p.items || []);
      setInvoices(inv.items || []);
    } catch (err) {
      console.error('Failed to load member profile', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !memberId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header Profile Summary */}
        <div className="p-6 bg-slate-950 border-b border-slate-800 flex justify-between items-start">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xl text-brand-400">
              {member?.full_name?.charAt(0) || 'M'}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-white tracking-tight">{member?.full_name}</h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20 font-semibold">
                  {member?.member_code}
                </span>
                <StatusBadge status={member?.status || 'active'} />
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  {member?.phone}
                </span>
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  {member?.email}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  Enrolled {formatDate(member?.registration_date)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {member && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenPayment(member)}
                  leftIcon={<Receipt className="w-4 h-4" />}
                >
                  Pay Due
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenSubscription(member)}
                  leftIcon={<CreditCard className="w-4 h-4" />}
                >
                  New Plan
                </Button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (6 Standard CRM Tabs) */}
        <div className="px-6 border-b border-slate-800 bg-slate-900/60 flex gap-6 overflow-x-auto text-xs font-semibold">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'memberships', label: 'Membership History' },
            { id: 'workouts', label: 'Workout Plans' },
            { id: 'progress', label: 'Workout Progress' },
            { id: 'payments', label: 'Payments & Invoices' },
            { id: 'timeline', label: 'Activity Timeline' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-brand-500 text-brand-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Current Membership</div>
                  <div className="text-base font-bold text-white mt-1">
                    {member?.active_subscription?.plan_name || 'No Active Plan'}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Expires:{' '}
                    <span className="text-slate-200 font-medium">
                      {formatDate(member?.active_subscription?.end_date)}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Outstanding Balance</div>
                  <div className="text-base font-bold text-amber-400 font-mono mt-1">
                    {formatCurrency(member?.active_subscription?.outstanding_balance_paise || 0)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Paid:{' '}
                    <span className="text-slate-200 font-mono">
                      {formatCurrency(member?.active_subscription?.amount_paid_paise || 0)}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div className="text-xs text-slate-400 uppercase font-semibold">Assigned Trainer</div>
                  <div className="text-base font-bold text-white mt-1">
                    {member?.trainer?.full_name || 'Unassigned (General floor)'}
                  </div>
                  <div className="text-xs text-brand-400 mt-1">
                    {member?.trainer?.specialization || 'Cardio & Machine Training'}
                  </div>
                </div>
              </div>

              {/* Fitness Goals & Medical notes */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Fitness Goals</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    {member?.fitness_goals || 'No specific goals recorded.'}
                  </p>
                </div>
                {member?.medical_notes && (
                  <div className="pt-3 border-t border-slate-850">
                    <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      Staff Medical / Exercise Advisory
                    </h4>
                    <p className="text-xs text-slate-300 mt-1">{member.medical_notes}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MEMBERSHIP HISTORY */}
          {activeTab === 'memberships' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-white text-sm">Subscription Records</h4>
                {member && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenSubscription(member)}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add Subscription
                  </Button>
                )}
              </div>
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                {member?.active_subscription ? (
                  <div className="p-4 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-bold text-white text-sm">{member.active_subscription.plan_name}</div>
                      <div className="text-slate-400 mt-0.5">
                        {formatDate(member.active_subscription.start_date)} to{' '}
                        {formatDate(member.active_subscription.end_date)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-white">
                        {formatCurrency(member.active_subscription.final_price_paise)}
                      </div>
                      <StatusBadge status={member.active_subscription.status} />
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No active or historical subscriptions found.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: WORKOUT PLANS */}
          {activeTab === 'workouts' && (
            <div className="space-y-4">
              <h4 className="font-bold text-white text-sm">Assigned Machine Workout Routines</h4>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex justify-between items-center">
                  <div className="font-semibold text-white text-sm">Machine Hypertrophy & Cardio Split</div>
                  <span className="px-2 py-0.5 rounded bg-brand-500/10 text-brand-400 text-xs font-semibold">
                    3 Days / Week
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-850">
                    <span className="text-brand-400 font-bold block mb-1">Day 1 — Upper Push & Cardio</span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside">
                      <li>Seated Chest Press (3 × 10 reps)</li>
                      <li>Shoulder Press Machine (3 × 12 reps)</li>
                      <li>Treadmill Incline Walk (20 mins)</li>
                    </ul>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-850">
                    <span className="text-brand-400 font-bold block mb-1">Day 2 — Legs & Pull</span>
                    <ul className="text-slate-400 space-y-1 list-disc list-inside">
                      <li>45-Degree Leg Press (4 × 12 reps)</li>
                      <li>Lat Pulldown Machine (3 × 10 reps)</li>
                      <li>Stationary Recumbent Bike (15 mins)</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: WORKOUT PROGRESS */}
          {activeTab === 'progress' && (
            <div className="space-y-4">
              <h4 className="font-bold text-white text-sm">Recent Completed Machine Sessions</h4>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-3">
                <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                  <span className="font-medium text-white">Seated Chest Press</span>
                  <span className="text-emerald-400 font-mono font-bold">PR: 55 kg × 10 reps</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                  <span className="font-medium text-white">45-Degree Leg Press</span>
                  <span className="text-emerald-400 font-mono font-bold">PR: 140 kg × 12 reps</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium text-white">Treadmill Endurance</span>
                  <span className="text-emerald-400 font-mono font-bold">Best: 25 mins @ 6.0 km/h</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PAYMENTS & INVOICES */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              <div>
                <h4 className="font-bold text-white text-sm mb-3">Issued Invoices</h4>
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950 divide-y divide-slate-800">
                  {invoices.length > 0 ? (
                    invoices.map((inv) => (
                      <div key={inv.id} className="p-3.5 flex justify-between items-center text-xs">
                        <div>
                          <div className="font-mono text-brand-400 font-bold">{inv.invoice_number}</div>
                          <div className="text-slate-400 text-[11px] mt-0.5">{formatDate(inv.invoice_date)}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="font-mono font-bold text-white">{formatCurrency(inv.total_paise)}</div>
                            <StatusBadge status={inv.status} />
                          </div>
                          <button
                            onClick={() => onViewInvoice(inv.id)}
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                            title="View Printable Receipt"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500">No invoices issued.</div>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-bold text-white text-sm mb-3">Payment Transactions</h4>
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950 divide-y divide-slate-800">
                  {payments.length > 0 ? (
                    payments.map((p) => (
                      <div key={p.id} className="p-3.5 flex justify-between items-center text-xs">
                        <div>
                          <div className="font-semibold text-white uppercase">{p.payment_method}</div>
                          <div className="text-slate-400 text-[11px] font-mono mt-0.5">
                            Ref: {p.transaction_reference || 'N/A'} • {formatDate(p.payment_date)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-bold text-emerald-400">
                            + {formatCurrency(p.amount_paise)}
                          </div>
                          <StatusBadge status={p.status} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500">No payments recorded.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ACTIVITY TIMELINE (Strictly NO attendance events) */}
          {activeTab === 'timeline' && (
            <div className="space-y-4">
              <h4 className="font-bold text-white text-sm">CRM Audit & Activity Trail</h4>
              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                {timeline.length > 0 ? (
                  timeline.map((evt, idx) => (
                    <div key={idx} className="relative">
                      <div className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-brand-500 ring-4 ring-slate-900" />
                      <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs">
                        <div className="flex justify-between items-start">
                          <span className="font-bold text-white">{evt.title}</span>
                          <span className="text-[10px] text-slate-500">{formatDate(evt.timestamp)}</span>
                        </div>
                        <p className="text-slate-400 mt-1">{evt.description}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500">No activity events recorded.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
