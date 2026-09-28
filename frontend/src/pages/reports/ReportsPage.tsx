import React, { useState } from 'react';
import {
  FileBarChart,
  Download,
  Users,
  Receipt,
  Wallet,
  CreditCard,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { Button } from '../../components/common/Button';

export const ReportsPage: React.FC = () => {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const downloadReport = async (endpoint: string, filename: string, reportId: string) => {
    setDownloading(reportId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = localStorage.getItem('gymcore_access_token');
      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to generate export dataset');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setSuccessMsg(`Successfully downloaded ${filename}`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Export download error', err);
      setErrorMsg(err.message || 'Failed to download report');
    } finally {
      setDownloading(null);
    }
  };

  const reports = [
    {
      id: 'members',
      title: 'Member Directory & Roster',
      desc: 'Complete member list with registration dates, contact details, active plans, expiration dates, and assigned trainers.',
      endpoint: '/api/v1/reports/members/csv',
      filename: `gymcore_members_roster_${new Date().toISOString().split('T')[0]}.csv`,
      icon: Users,
      iconColor: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
      badge: 'Full Directory',
    },
    {
      id: 'payments',
      title: 'Financial Payments & Revenue Ledger',
      desc: 'Itemized transaction ledger with invoice numbers, payment methods (UPI/Card/Cash), transaction references, and amounts in INR.',
      endpoint: '/api/v1/reports/payments/csv',
      filename: `gymcore_payments_ledger_${new Date().toISOString().split('T')[0]}.csv`,
      icon: Receipt,
      iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      badge: 'GST & Audit Ready',
    },
    {
      id: 'expenses',
      title: 'Operating Expenses Ledger',
      desc: 'Operational expense records broken down by categories (Premises Rent, Commercial Power, Salaries, Utilities, Supplies) and vendors.',
      endpoint: '/api/v1/reports/expenses/csv',
      filename: `gymcore_operating_expenses_${new Date().toISOString().split('T')[0]}.csv`,
      icon: Wallet,
      iconColor: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
      badge: 'Cash Flow',
    },
    {
      id: 'subscriptions',
      title: 'Subscriptions & Expiry Audit',
      desc: 'Complete lifecycle audit of all member subscriptions, start & end dates, final prices, amounts collected, and outstanding balances.',
      endpoint: '/api/v1/reports/subscriptions/csv',
      filename: `gymcore_subscriptions_audit_${new Date().toISOString().split('T')[0]}.csv`,
      icon: CreditCard,
      iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      badge: 'Lifecycle Audit',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Reports & Data Exports</h2>
          <p className="text-sm text-slate-400 mt-1">
            Export comprehensive CSV datasets for accounting, compliance, and gym operations audit
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {reports.map((r) => {
          const Icon = r.icon;
          const isCurrentDownloading = downloading === r.id;

          return (
            <div
              key={r.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md flex flex-col justify-between hover:border-slate-700 transition-all group"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg border ${r.iconColor}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base group-hover:text-brand-400 transition-colors">
                        {r.title}
                      </h3>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                        {r.badge}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 mt-3 leading-relaxed">{r.desc}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
                <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Standard CSV Format</span>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isCurrentDownloading}
                  onClick={() => downloadReport(r.endpoint, r.filename, r.id)}
                  leftIcon={<Download className="w-4 h-4" />}
                >
                  Download CSV
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
