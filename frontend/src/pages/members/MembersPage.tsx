import React, { useState, useEffect } from 'react';
import { Users, Search, Plus, Filter, Download, Upload, Phone, Mail, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { Member, MembershipPlan, Payment, Subscription } from '../../types';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';
import { RegisterMemberModal } from '../../components/crm/RegisterMemberModal';
import { MemberProfileModal } from '../../components/crm/MemberProfileModal';
import { PurchaseSubscriptionModal } from '../../components/crm/PurchaseSubscriptionModal';
import { RecordPaymentModal } from '../../components/crm/RecordPaymentModal';
import { InvoiceReceiptModal } from '../../components/crm/InvoiceReceiptModal';
import { CSVImportModal } from '../../components/crm/CSVImportModal';

export const MembersPage: React.FC = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals state
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [subscriptionTargetMember, setSubscriptionTargetMember] = useState<Member | null>(null);
  const [paymentTargetMember, setPaymentTargetMember] = useState<Member | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (searchTerm) queryParams.set('search', searchTerm);
      if (statusFilter && statusFilter !== 'all') queryParams.set('status', statusFilter);
      queryParams.set('page', page.toString());
      queryParams.set('page_size', '10');

      const data = await api.get<{
        items: Member[];
        total: number;
        page: number;
        page_size: number;
        total_pages: number;
      }>(`/members?${queryParams.toString()}`);

      setMembers(data.items);
      setTotal(data.total);
      setTotalPages(data.total_pages);
    } catch (err) {
      console.error('Failed to load members', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const planList = await api.get<MembershipPlan[]>('/plans?only_active=true');
      setPlans(planList);
    } catch (err) {
      console.error('Failed to load plans', err);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMembers();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, statusFilter, page]);

  const handleExportCSV = () => {
    const token = localStorage.getItem('gymcore_access_token');
    window.open(`/api/v1/members/export/csv?token=${token}`, '_blank');
  };

  const handleOpenProfile = (id: string) => {
    setSelectedMemberId(id);
    setIsProfileOpen(true);
  };

  const handleOpenInvoiceReceipt = async (invoiceId: string) => {
    try {
      const inv = await api.get<any>(`/payments/invoices/${invoiceId}`);
      setSelectedInvoice(inv);
      setIsInvoiceOpen(true);
    } catch (err) {
      console.error('Error fetching invoice', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Member Directory</h2>
          <p className="text-sm text-slate-400 mt-1">
            {total} registered members • Full profile CRM, subscriptions, and billing
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsImportOpen(true)}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Import CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            leftIcon={<Download className="w-4 h-4" />}
          >
            Export
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsRegisterOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Register New Member
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, ID, phone, or email..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-950 border border-slate-800 text-sm text-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="expiring_soon">Expiring Soon</option>
            <option value="expired">Expired</option>
            <option value="frozen">Frozen</option>
          </select>
          <Button variant="ghost" size="sm" onClick={fetchMembers} title="Refresh Table">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </Button>
        </div>
      </div>

      {/* Member Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        {isLoading ? (
          <div className="p-6">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h4 className="text-base font-bold text-white">No members found</h4>
            <p className="text-xs text-slate-500 mt-1">Try adjusting your search criteria or register a new member.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/70 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3.5">Member</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Current Plan</th>
                  <th className="px-5 py-3.5">Assigned Trainer</th>
                  <th className="px-5 py-3.5">Expiry Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {members.map((member) => (
                  <tr key={member.id} className="hover:bg-slate-850/50 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-white">{member.full_name}</div>
                      <div className="text-xs text-brand-400 font-mono mt-0.5">{member.member_code}</div>
                    </td>
                    <td className="px-5 py-4 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        <span>{member.phone}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                        <span>{member.email}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-200">
                      {member.active_subscription?.plan_name || 'No Plan'}
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {member.trainer?.full_name || 'Unassigned'}
                    </td>
                    <td className="px-5 py-4 text-slate-300 font-mono text-xs">
                      {formatDate(member.active_subscription?.end_date)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={member.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleOpenProfile(member.id)}
                        className="text-xs text-brand-400 hover:text-brand-300 font-semibold px-2.5 py-1.5 rounded bg-brand-500/10 hover:bg-brand-500/20 transition-colors cursor-pointer"
                      >
                        Profile & CRM
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {total > 0 && (
          <div className="px-5 py-3.5 bg-slate-950/60 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
            <div>
              Showing Page <strong className="text-white">{page}</strong> of{' '}
              <strong className="text-white">{totalPages}</strong> ({total} total members)
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <RegisterMemberModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onSuccess={() => fetchMembers()}
      />

      <CSVImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={() => fetchMembers()}
      />

      <MemberProfileModal
        isOpen={isProfileOpen}
        memberId={selectedMemberId}
        onClose={() => setIsProfileOpen(false)}
        onOpenSubscription={(m) => {
          setSubscriptionTargetMember(m);
        }}
        onOpenPayment={(m) => {
          setPaymentTargetMember(m);
        }}
        onViewInvoice={(invId) => {
          handleOpenInvoiceReceipt(invId);
        }}
      />

      {subscriptionTargetMember && (
        <PurchaseSubscriptionModal
          isOpen={!!subscriptionTargetMember}
          member={subscriptionTargetMember}
          plans={plans}
          onClose={() => setSubscriptionTargetMember(null)}
          onSuccess={() => {
            fetchMembers();
            if (selectedMemberId) handleOpenProfile(selectedMemberId);
          }}
        />
      )}

      {paymentTargetMember && (
        <RecordPaymentModal
          isOpen={!!paymentTargetMember}
          member={paymentTargetMember}
          onClose={() => setPaymentTargetMember(null)}
          onSuccess={() => {
            fetchMembers();
            if (selectedMemberId) handleOpenProfile(selectedMemberId);
          }}
        />
      )}

      <InvoiceReceiptModal
        isOpen={isInvoiceOpen}
        invoice={selectedInvoice}
        onClose={() => setIsInvoiceOpen(false)}
      />
    </div>
  );
};
