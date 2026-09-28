import React, { useState, useEffect } from 'react';
import { Receipt, Plus, Download, RefreshCw, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { Payment, Member } from '../../types';
import { api } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/format';
import { InvoiceReceiptModal } from '../../components/crm/InvoiceReceiptModal';
import { RecordPaymentModal } from '../../components/crm/RecordPaymentModal';

export const PaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals state
  const [isRecordOpen, setIsRecordOpen] = useState<boolean>(false);
  const [recordMember, setRecordMember] = useState<Member | null>(null);
  const [membersList, setMembersList] = useState<Member[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState<boolean>(false);

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const data = await api.get<{
        items: Payment[];
        total: number;
        page: number;
        page_size: number;
      }>(`/payments?page=${page}&page_size=${pageSize}`);
      setPayments(data.items);
      setTotal(data.total);
    } catch (err) {
      console.error('Failed to load payments', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const data = await api.get<{ items: Member[] }>('/members?page_size=100');
      setMembersList(data.items);
      if (data.items.length > 0) {
        setRecordMember(data.items[0]);
      }
    } catch (err) {
      console.error('Failed to load members', err);
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchMembers();
  }, [page]);

  const handleOpenReceipt = async (p: Payment) => {
    if (p.invoice_id) {
      try {
        const inv = await api.get<any>(`/payments/invoices/${p.invoice_id}`);
        setSelectedInvoice(inv);
        setIsInvoiceOpen(true);
      } catch (err) {
        console.error('Error fetching invoice', err);
      }
    } else {
      // Create synthetic receipt object
      setSelectedInvoice({
        id: p.id,
        invoice_number: p.transaction_reference || `REC-${p.id.slice(0, 8)}`,
        invoice_date: p.payment_date,
        subtotal_paise: p.amount_paise,
        discount_paise: 0,
        tax_paise: intRound(p.amount_paise * 0.18 / 1.18),
        total_paise: p.amount_paise,
        amount_paid_paise: p.amount_paise,
        status: 'paid',
        member_name: p.member_name,
        member_code: p.member_code,
        items: [
          {
            description: `Payment via ${p.payment_method.toUpperCase()}`,
            quantity: 1,
            unit_price_paise: p.amount_paise,
            total_paise: p.amount_paise,
          },
        ],
      });
      setIsInvoiceOpen(true);
    }
  };

  function intRound(val: number): number {
    return Math.round(val);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Payments & Invoicing</h2>
          <p className="text-sm text-slate-400 mt-1">
            {total} recorded transactions • Live receipt generation and balance reconciliation
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={fetchPayments} title="Refresh Transactions">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsRecordOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Record Payment
          </Button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        {isLoading ? (
          <div className="p-6">
            <TableSkeleton rows={5} cols={7} />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Receipt className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h4 className="text-base font-bold text-white">No payment transactions found</h4>
            <p className="text-xs text-slate-500 mt-1">Record member dues or membership fees to generate receipts.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/70 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3.5">Reference</th>
                  <th className="px-5 py-3.5">Member</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {payments.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-850/50 transition-colors">
                    <td className="px-5 py-4 font-mono text-xs text-brand-400">
                      {t.transaction_reference || 'N/A'}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-white">{t.member_name || 'Member'}</div>
                      <div className="text-xs text-slate-500 font-mono">{t.member_code}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-xs uppercase font-mono border border-slate-700">
                        {t.payment_method}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-bold text-white font-mono">
                      {formatCurrency(t.amount_paise)}
                    </td>
                    <td className="px-5 py-4 text-xs font-mono text-slate-400">
                      {formatDate(t.payment_date)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleOpenReceipt(t)}
                        className="inline-flex items-center gap-1.5 text-xs text-brand-400 hover:text-brand-300 font-semibold px-2.5 py-1.5 rounded hover:bg-brand-500/10 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > 0 && (
          <div className="px-5 py-3.5 bg-slate-950/60 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
            <div>
              Showing Page <strong className="text-white">{page}</strong> of{' '}
              <strong className="text-white">{totalPages}</strong> ({total} transactions)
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

      {recordMember && (
        <RecordPaymentModal
          isOpen={isRecordOpen}
          member={recordMember}
          onClose={() => setIsRecordOpen(false)}
          onSuccess={() => fetchPayments()}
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
