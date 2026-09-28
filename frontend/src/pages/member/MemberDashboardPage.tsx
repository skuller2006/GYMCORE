import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Dumbbell,
  Receipt,
  Activity,
  ShieldCheck,
  Plus,
  Clock,
  Printer,
  User as UserIcon,
  Phone,
  MapPin,
  HeartPulse,
  Save,
  CheckCircle,
  FileText,
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { formatCurrency, formatDate } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Exercise, WorkoutPlan, Member, Invoice, Payment } from '../../types';
import { LogWorkoutModal } from '../../components/crm/LogWorkoutModal';
import { ProgressCharts } from '../../components/crm/ProgressCharts';
import { InvoiceReceiptModal } from '../../components/crm/InvoiceReceiptModal';

export const MemberDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [member, setMember] = useState<Member | null>(null);
  const [activePlan, setActivePlan] = useState<WorkoutPlan | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [progress, setProgress] = useState<any | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);

  // Navigation tab: 'routine' | 'invoices' | 'profile'
  const [activeTab, setActiveTab] = useState<'routine' | 'invoices' | 'profile'>('routine');

  // Modals state
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | undefined>(undefined);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    fitness_goals: '',
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      // 1. Fetch own member profile
      let memberData: Member | null = null;
      try {
        memberData = await api.get<Member>('/members/me');
        setMember(memberData);
        setProfileForm({
          full_name: memberData.full_name || '',
          phone: memberData.phone || '',
          address: memberData.address || '',
          emergency_contact_name: memberData.emergency_contact_name || '',
          emergency_contact_phone: memberData.emergency_contact_phone || '',
          fitness_goals: memberData.fitness_goals || '',
        });
      } catch (e) {
        console.warn('Could not load /members/me directly', e);
      }

      const targetMemberId = memberData?.id || user?.id;

      // 2. Fetch exercise library and user-assigned workout plans
      const [exList, planList] = await Promise.all([
        api.get<Exercise[]>('/workouts/exercises'),
        targetMemberId
          ? api.get<WorkoutPlan[]>(`/workouts/plans?member_id=${targetMemberId}`)
          : api.get<WorkoutPlan[]>('/workouts/plans'),
      ]);
      setExercises(exList);
      if (planList && planList.length > 0) {
        setActivePlan(planList[0]);
      } else {
        setActivePlan(null);
      }

      // 3. Fetch progress if member id exists
      if (targetMemberId) {
        try {
          const prog = await api.get<any>(`/workouts/progress/${targetMemberId}`);
          setProgress(prog);
        } catch {
          setProgress(null);
        }

        // 4. Fetch member's real payments
        try {
          const payRes = await api.get<{ items: Payment[] }>(`/payments?member_id=${targetMemberId}`);
          setPayments(payRes.items || []);
        } catch {
          setPayments([]);
        }
      }
    } catch (err) {
      console.error('Failed to load member dashboard', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleOpenLogModal = (exerciseId?: string) => {
    setSelectedExerciseId(exerciseId);
    setIsLogModalOpen(true);
  };

  const handleViewReceipt = (payment: Payment) => {
    const invoiceNumber =
      payment.transaction_reference ||
      (payment.invoice_id
        ? `INV-${payment.invoice_id.slice(0, 8).toUpperCase()}`
        : `REC-${payment.id.slice(0, 8).toUpperCase()}`);
    const subtotal = Math.round((payment.amount_paise * 100) / 118);
    const tax = payment.amount_paise - subtotal;

    const realInvoice: Invoice = {
      id: payment.invoice_id || payment.id,
      invoice_number: invoiceNumber,
      member_id: member?.id || '',
      member_name: member?.full_name || user?.full_name || 'Member',
      member_code: member?.member_code || '',
      member_phone: member?.phone,
      member_email: member?.email || user?.email,
      member_address: member?.address,
      invoice_date: payment.payment_date,
      subtotal_paise: subtotal,
      tax_paise: tax,
      discount_paise: 0,
      total_paise: payment.amount_paise,
      amount_paid_paise: payment.amount_paise,
      status: 'paid',
      created_at: payment.created_at,
      items: [
        {
          id: `item-${payment.id.slice(0, 6)}`,
          description:
            member?.active_subscription?.plan_name ||
            'Gym Membership & Facility Access Fee',
          quantity: 1,
          unit_price_paise: subtotal,
          total_paise: subtotal,
        },
      ],
    };
    setSelectedInvoice(realInvoice);
    setIsReceiptModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSuccessMsg(null);
    try {
      const updated = await api.patch<Member>('/members/me', profileForm);
      setMember(updated);
      setProfileSuccessMsg('Profile and emergency contact information updated successfully!');
      setTimeout(() => setProfileSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to update member profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const activeSub = member?.active_subscription;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-850 p-6 rounded-2xl border border-slate-800 shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white tracking-tight">
              Welcome back, {member?.full_name || user?.full_name || 'Member'}!
            </h2>
            {member?.member_code && (
              <span className="px-2.5 py-0.5 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 font-mono text-xs font-bold">
                {member.member_code}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Personal workout plans, machine progress analytics, invoices & printable GST receipts
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => handleOpenLogModal()}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Log Workout Session
        </Button>
      </div>

      {/* Primary Member Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Current Membership"
          value={activeSub ? (activeSub.plan_name || activeSub.plan?.name || 'Active Membership') : 'No Active Plan'}
          subtitle={
            activeSub
              ? activeSub.status === 'frozen'
                ? 'Membership Currently Frozen'
                : `Expires ${formatDate(activeSub.end_date)}`
              : 'Contact reception to enroll'
          }
          icon={CreditCard}
          iconColor="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <StatCard
          title="Assigned Trainer"
          value={member?.trainer?.full_name || (member as any)?.trainer?.user?.full_name || 'Not Assigned'}
          subtitle={member?.trainer?.specialization || 'General Floor Access'}
          icon={ShieldCheck}
          iconColor="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
        <StatCard
          title="Sessions Completed"
          value={(progress?.total_sessions_logged || 0).toString()}
          subtitle={
            (progress?.total_sessions_logged || 0) > 0
              ? 'Verified machine routines'
              : 'No sessions logged yet'
          }
          icon={Activity}
          iconColor="text-brand-400 bg-brand-500/10 border-brand-500/20"
        />
        <StatCard
          title="Membership Dues"
          value={activeSub ? formatCurrency(activeSub.outstanding_balance_paise) : '₹0'}
          subtitle={
            activeSub && activeSub.outstanding_balance_paise > 0
              ? 'Outstanding balance pending'
              : 'Zero outstanding dues'
          }
          icon={Receipt}
          iconColor="text-purple-400 bg-purple-500/10 border-purple-500/20"
        />
      </div>

      {/* Tab Navigation */}
      <div className="flex border-b border-slate-800 gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('routine')}
          className={`pb-3 transition-colors relative flex items-center gap-2 ${
            activeTab === 'routine'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Workout Routine & Progress</span>
        </button>

        <button
          onClick={() => setActiveTab('invoices')}
          className={`pb-3 transition-colors relative flex items-center gap-2 ${
            activeTab === 'invoices'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Membership & Invoices</span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-3 transition-colors relative flex items-center gap-2 ${
            activeTab === 'profile'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>My Profile & Emergency Info</span>
        </button>
      </div>

      {/* TAB 1: Routine & Progress */}
      {activeTab === 'routine' && (
        <div className="space-y-6">
          {/* Today's Active Machine Routine */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-brand-400" />
                  <span>
                    {activePlan ? activePlan.name : "Assigned Machine Routine"}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {activePlan?.goal || (activePlan ? 'Personalized machine routine' : 'No workout plan assigned')}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenLogModal()}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Log Sets
              </Button>
            </div>

            <div className="divide-y divide-slate-800">
              {activePlan && activePlan.days && activePlan.days[0]?.exercises && activePlan.days[0].exercises.length > 0 ? (
                activePlan.days[0].exercises.map((e, idx) => (
                  <div key={idx} className="py-3.5 flex justify-between items-center text-sm">
                    <div>
                      <div className="font-semibold text-white">{e.exercise?.name || 'Exercise'}</div>
                      <div className="text-xs text-slate-400">
                        {e.exercise?.equipment_name || 'Machine'} • {e.exercise?.target_muscle_group}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-xs font-semibold text-brand-400 font-mono">
                          {e.sets} sets {e.target_reps ? `× ${e.target_reps} reps` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          Target: {e.target_weight_kg ? `${e.target_weight_kg} kg` : `${Math.round((e.target_duration_seconds || 1200) / 60)} mins`}
                        </div>
                      </div>
                      <button
                        onClick={() => handleOpenLogModal(e.exercise_id)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium cursor-pointer"
                        title="Log sets for this exercise"
                      >
                        + Log
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
                  <Dumbbell className="w-8 h-8 text-slate-700" />
                  <p className="text-slate-400 font-medium">No workout plan assigned yet</p>
                  <p className="text-slate-500 max-w-sm">
                    Your trainer will assign a personalized machine workout routine for your goals. You can also log individual machine sets anytime using the "Log Sets" button.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Performance Charts */}
          <ProgressCharts
            records={progress?.personal_records || []}
            weightPoints={progress?.exercise_weight_trends || []}
            cardioPoints={progress?.cardio_trends || []}
            totalSessions={progress?.total_sessions_logged || 0}
          />
        </div>
      )}

      {/* TAB 2: Invoices & Receipts */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-emerald-400" />
                  <span>Payment History & Invoices</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tax invoices and printable GST receipts for gym membership fees
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/70 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-5 py-3">Receipt / Ref #</th>
                    <th className="px-5 py-3">Plan / Description</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {payments.length > 0 ? (
                    payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-850/40">
                        <td className="px-5 py-4 font-mono font-medium text-brand-400">
                          {p.transaction_reference || `REC-${p.id.slice(0, 8).toUpperCase()}`}
                        </td>
                        <td className="px-5 py-4 font-semibold text-white">
                          {member?.active_subscription?.plan_name || 'Gym Membership & Facility Access'}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-400">
                          {formatDate(p.payment_date)}
                        </td>
                        <td className="px-5 py-4 uppercase text-xs font-mono text-slate-300">
                          {p.payment_method}
                        </td>
                        <td className="px-5 py-4 font-bold text-white">
                          {formatCurrency(p.amount_paise)}
                        </td>
                        <td className="px-5 py-4">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium">
                            {p.status || 'Paid'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Printer className="w-3.5 h-3.5" />}
                            onClick={() => handleViewReceipt(p)}
                          >
                            Print Receipt
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500 text-xs">
                        <Receipt className="w-8 h-8 text-slate-700 mx-auto mb-2" />
                        <p className="text-slate-400 font-medium">No payment receipts on record</p>
                        <p className="text-slate-500 mt-0.5">
                          Membership fee receipts will appear here once payments are recorded by the front desk.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Profile & Emergency Info */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-brand-400" />
                <h3 className="font-semibold text-white text-base">Personal & Emergency Details</h3>
              </div>
              <Button type="submit" variant="primary" size="sm" isLoading={isSavingProfile} leftIcon={<Save className="w-4 h-4" />}>
                Save Profile
              </Button>
            </div>

            {profileSuccessMsg && (
              <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                <span>{profileSuccessMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Residential Address
                </label>
                <input
                  type="text"
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Emergency Contact Name
                </label>
                <input
                  type="text"
                  value={profileForm.emergency_contact_name}
                  onChange={(e) => setProfileForm({ ...profileForm, emergency_contact_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Emergency Contact Phone
                </label>
                <input
                  type="tel"
                  value={profileForm.emergency_contact_phone}
                  onChange={(e) => setProfileForm({ ...profileForm, emergency_contact_phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Fitness Goals & Conditioning Target
                </label>
                <textarea
                  rows={3}
                  value={profileForm.fitness_goals}
                  onChange={(e) => setProfileForm({ ...profileForm, fitness_goals: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Log Workout Modal */}
      {(member?.id || user?.id) && (
        <LogWorkoutModal
          isOpen={isLogModalOpen}
          memberId={member?.id || user?.id || ''}
          exercises={exercises}
          initialExerciseId={selectedExerciseId}
          onClose={() => setIsLogModalOpen(false)}
          onSuccess={() => loadData()}
        />
      )}

      {/* Printable Invoice Receipt Modal */}
      <InvoiceReceiptModal
        isOpen={isReceiptModalOpen}
        invoice={selectedInvoice}
        onClose={() => setIsReceiptModalOpen(false)}
      />
    </div>
  );
};
