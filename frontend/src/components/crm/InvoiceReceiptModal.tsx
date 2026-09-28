import React from 'react';
import { X, Printer, Download, Dumbbell, CheckCircle2 } from 'lucide-react';
import { Button } from '../common/Button';
import { Invoice } from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';

interface InvoiceReceiptModalProps {
  isOpen: boolean;
  invoice: Invoice | null;
  onClose: () => void;
}

export const InvoiceReceiptModal: React.FC<InvoiceReceiptModalProps> = ({
  isOpen,
  invoice,
  onClose,
}) => {
  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const balanceDue = Math.max(0, invoice.total_paise - invoice.amount_paid_paise);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white text-slate-900 rounded-2xl shadow-2xl p-8 my-8 print:p-0 print:m-0 print:w-full print:shadow-none print:border-none">
        {/* Modal Controls (Hidden in Print) */}
        <div className="flex justify-between items-center pb-4 mb-6 border-b border-slate-200 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-slate-100 text-slate-800">
              Tax Invoice / Payment Receipt
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              leftIcon={<Printer className="w-4 h-4 text-slate-600" />}
              className="text-slate-700 border-slate-300 hover:bg-slate-100"
            >
              Print Receipt
            </Button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Tax Invoice Content */}
        <div className="space-y-6">
          {/* Header */}
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <span className="text-xl font-extrabold tracking-tight text-slate-900 font-sans">
                  GYM<span className="text-emerald-600">CORE</span>
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                <p className="font-semibold text-slate-800">GYMCORE Fitness Center Pvt. Ltd.</p>
                <p>Plot 42, Silicon Valley High Street, Financial District</p>
                <p>Hyderabad, Telangana, 500081</p>
                <p>GSTIN: <span className="font-mono font-medium">36AAAAA0000A1Z5</span></p>
                <p>Phone: +91 98765 43210 | contact@gymcore.local</p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-xl font-black text-slate-900 tracking-tight">RECEIPT</div>
              <div className="text-xs text-slate-600 mt-1 font-mono font-bold text-emerald-700">
                {invoice.invoice_number}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Date: <span className="font-medium text-slate-800">{formatDate(invoice.invoice_date)}</span>
              </div>
              <div className="mt-2">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    invoice.status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {invoice.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          {/* Billed To Member */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px] block mb-1">
              Billed To Member
            </span>
            <div className="font-bold text-slate-900 text-sm">
              {(invoice as any).member_name || 'Member'}
            </div>
            <div className="text-slate-600 mt-0.5 space-x-2">
              <span>Member ID: <strong className="font-mono">{(invoice as any).member_code || 'N/A'}</strong></span>
              {(invoice as any).member_phone && <span>• {(invoice as any).member_phone}</span>}
              {(invoice as any).member_email && <span>• {(invoice as any).member_email}</span>}
            </div>
          </div>

          {/* Line Items Table */}
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-300 text-slate-600 font-bold uppercase tracking-wider">
                <th className="py-2">Item Description</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Unit Price</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {invoice.items && invoice.items.length > 0 ? (
                invoice.items.map((item, idx) => (
                  <tr key={idx} className="py-2">
                    <td className="py-2.5 font-medium text-slate-800">{item.description}</td>
                    <td className="py-2.5 text-center text-slate-600">{item.quantity}</td>
                    <td className="py-2.5 text-right font-mono">{formatCurrency(item.unit_price_paise)}</td>
                    <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(item.total_paise)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-2.5 font-medium text-slate-800">Membership Subscription</td>
                  <td className="py-2.5 text-center text-slate-600">1</td>
                  <td className="py-2.5 text-right font-mono">{formatCurrency(invoice.total_paise)}</td>
                  <td className="py-2.5 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(invoice.total_paise)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Financial Breakdown Summary */}
          <div className="border-t border-slate-200 pt-3 flex justify-end">
            <div className="w-64 space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Subtotal (Net of Taxes):</span>
                <span className="font-mono text-slate-800">{formatCurrency(invoice.subtotal_paise)}</span>
              </div>
              {invoice.discount_paise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount Applied:</span>
                  <span className="font-mono">− {formatCurrency(invoice.discount_paise)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST (18% inclusive):</span>
                <span className="font-mono text-slate-800">{formatCurrency(invoice.tax_paise)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-200 text-sm">
                <span>Grand Total:</span>
                <span className="font-mono text-slate-900">{formatCurrency(invoice.total_paise)}</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700">
                <span>Amount Paid:</span>
                <span className="font-mono">{formatCurrency(invoice.amount_paid_paise)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-100">
                <span>Balance Due:</span>
                <span className={`font-mono ${balanceDue > 0 ? 'text-rose-600' : 'text-slate-600'}`}>
                  {formatCurrency(balanceDue)}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-6 border-t border-slate-200 text-center text-[10px] text-slate-500 space-y-1">
            <p>Thank you for choosing GYMCORE Fitness Center. This is a computer-generated tax receipt.</p>
            <p>For questions regarding billing or renewals, please visit the front desk or email billing@gymcore.local.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
