import React, { useState, useEffect } from 'react';
import {
  Users,
  CreditCard,
  AlertTriangle,
  Receipt,
  Wallet,
  TrendingUp,
  RefreshCw,
  PieChart as PieIcon,
  Calendar,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';
import { DashboardOverview } from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';
import { Link } from 'react-router-dom';

export const AdminDashboardPage: React.FC = () => {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.get<DashboardOverview>('/analytics/dashboard');
      setOverview(data);
    } catch (err: any) {
      console.error('Failed to load dashboard analytics', err);
      setError(err.message || 'Unable to load live operations metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const kpis = overview?.kpis;

  // Format Recharts data (values in Rupees for cleaner chart display)
  const chartData = (overview?.revenue_trends || []).map((t) => ({
    month: t.month,
    Revenue: Math.round(t.revenue_paise / 100),
    Expenses: Math.round(t.expenses_paise / 100),
    Surplus: Math.round(t.surplus_paise / 100),
  }));

  const hasFinancialData = chartData.some((t) => t.Revenue > 0 || t.Expenses > 0);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl shadow-xl text-xs space-y-1.5 backdrop-blur-md">
          <p className="font-semibold text-white mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}:
              </span>
              <span className="font-mono font-bold text-white">
                {formatCurrency(entry.value * 100)}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome with Quick Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-850 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-white tracking-tight">Operations Overview</h2>
            <button
              onClick={fetchDashboardData}
              title="Refresh Analytics"
              disabled={isLoading}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-400' : ''}`} />
            </button>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Real-time cardio & machine gym operations, membership cashflows, and expiry alerts
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/members">
            <Button variant="primary" size="sm" leftIcon={<Users className="w-4 h-4" />}>
              Add Member
            </Button>
          </Link>
          <Link to="/payments">
            <Button variant="secondary" size="sm" leftIcon={<Receipt className="w-4 h-4" />}>
              Record Payment
            </Button>
          </Link>
          <Link to="/expenses">
            <Button variant="outline" size="sm" leftIcon={<Wallet className="w-4 h-4" />}>
              Record Expense
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchDashboardData}>
            Retry
          </Button>
        </div>
      )}

      {/* Primary Operations & Membership KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Registered Members"
          value={isLoading ? '...' : (kpis?.total_members || 0).toString()}
          subtitle="Cumulative CRM profiles"
          icon={Users}
          iconColor="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
        <StatCard
          title="Active Memberships"
          value={isLoading ? '...' : (kpis?.active_memberships || 0).toString()}
          subtitle="Valid gym floor access"
          icon={CreditCard}
          iconColor="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <StatCard
          title="Expiring Within 7 Days"
          value={isLoading ? '...' : (kpis?.expiring_soon_count || 0).toString()}
          subtitle="Automated alerts queued"
          icon={AlertTriangle}
          iconColor="text-amber-400 bg-amber-500/10 border-amber-500/20"
        />
        <StatCard
          title="Revenue (This Month)"
          value={isLoading ? '...' : formatCurrency(kpis?.revenue_month_paise || 0)}
          subtitle={`Total: ${formatCurrency(kpis?.revenue_collected_paise || 0)}`}
          icon={Receipt}
          iconColor="text-brand-400 bg-brand-500/10 border-brand-500/20"
        />
      </div>

      {/* Secondary Financial Stability KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Outstanding Receivables"
          value={isLoading ? '...' : formatCurrency(kpis?.outstanding_balance_paise || 0)}
          subtitle="Unpaid dues pending follow-up"
          icon={Receipt}
          iconColor="text-rose-400 bg-rose-500/10 border-rose-500/20"
        />
        <StatCard
          title="Operating Expenses"
          value={isLoading ? '...' : formatCurrency(kpis?.total_expenses_paise || 0)}
          subtitle={`This Month: ${formatCurrency(kpis?.expenses_month_paise || 0)}`}
          icon={Wallet}
          iconColor="text-purple-400 bg-purple-500/10 border-purple-500/20"
        />
        <StatCard
          title="Operating Surplus"
          value={isLoading ? '...' : formatCurrency(kpis?.operating_surplus_paise || 0)}
          subtitle="Revenue collected − operating expenses"
          icon={TrendingUp}
          iconColor={
            (kpis?.operating_surplus_paise || 0) >= 0
              ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
              : 'text-rose-400 bg-rose-500/10 border-rose-500/20'
          }
        />
      </div>

      {/* Financial Analytics & Plan Distribution Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Financial Trends Bar Chart (2 cols) */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-white text-base">Monthly Cash Flow & Expenses</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Past 6 months revenue vs recorded operational costs (in ₹)
              </p>
            </div>
            <Link to="/expenses" className="text-xs text-brand-400 hover:text-brand-300 font-medium">
              Expense details →
            </Link>
          </div>

          <div className="h-64 w-full">
            {hasFinancialData ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748b" tick={{ fontSize: 12 }} />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    wrapperStyle={{ fontSize: '12px', paddingBottom: '10px' }}
                  />
                  <Bar dataKey="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Expenses" fill="#a855f7" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Surplus" fill="#38bdf8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs py-10">
                <TrendingUp className="w-8 h-8 text-slate-700 mb-2" />
                <span className="text-slate-400 font-medium">No recorded revenue or expenses yet</span>
                <span className="text-slate-500 mt-0.5">User-defined transactions will be charted automatically.</span>
              </div>
            )}
          </div>
        </div>

        {/* Membership Plan Distribution Breakdown (1 col) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-white text-base flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-brand-400" />
              <span>Plan Distribution</span>
            </h3>
            <Link to="/memberships" className="text-xs text-brand-400 hover:text-brand-300 font-medium">
              Manage plans →
            </Link>
          </div>

          <p className="text-xs text-slate-400 mb-4">
            Active membership enrollment breakdown across standard gym tiers
          </p>

          <div className="space-y-3.5 flex-1">
            {(overview?.plan_distribution || []).map((p) => (
              <div key={p.plan_id} className="space-y-1.5">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-medium text-slate-200">{p.plan_name}</span>
                  <span className="font-mono text-slate-400">
                    <strong className="text-white">{p.member_count}</strong> ({p.percentage}%)
                  </span>
                </div>
                <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                  <div
                    className="bg-gradient-to-r from-brand-500 to-emerald-400 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(p.percentage, 4))}%` }}
                  />
                </div>
              </div>
            ))}

            {(!overview?.plan_distribution || overview.plan_distribution.length === 0) && (
              <div className="py-8 text-center text-slate-500 text-xs">
                No active plan subscriptions yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Two Column Layout: Recent Subscriptions & Expiry Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Subscriptions Table */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white text-base">Recent Subscriptions</h3>
            <Link to="/memberships" className="text-xs text-brand-400 hover:text-brand-300 font-medium">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/60">
            {(overview?.recent_subscriptions || []).map((sub) => (
              <div key={sub.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-white">{sub.member_name}</div>
                  <div className="text-xs text-slate-400">
                    {sub.plan_name} • <span className="font-mono text-brand-400">{sub.member_code}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-slate-200">
                    {formatCurrency(sub.amount_paise)}
                  </div>
                  <StatusBadge status={sub.status} />
                </div>
              </div>
            ))}

            {(!overview?.recent_subscriptions || overview.recent_subscriptions.length === 0) && (
              <div className="py-8 text-center text-slate-500 text-xs">
                No recent subscriptions found
              </div>
            )}
          </div>
        </div>

        {/* Expiry Attention Queue */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Memberships Expiring Soon</span>
            </h3>
            <Link to="/memberships" className="text-xs text-brand-400 hover:text-brand-300 font-medium">
              Action queue →
            </Link>
          </div>
          <div className="divide-y divide-slate-800/60">
            {(overview?.expiring_soon || []).map((item) => (
              <div key={item.subscription_id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium text-white flex items-center gap-2">
                    <span>{item.member_name}</span>
                    <span className="text-[11px] font-mono text-slate-400">({item.member_code})</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {item.plan_name} • Expires {formatDate(item.end_date)}
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`px-2 py-1 rounded text-xs font-semibold border ${
                      item.days_remaining <= 1
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}
                  >
                    {item.days_remaining === 0 ? 'Today' : `${item.days_remaining}d left`}
                  </span>
                </div>
              </div>
            ))}

            {(!overview?.expiring_soon || overview.expiring_soon.length === 0) && (
              <div className="py-8 text-center text-slate-500 text-xs flex flex-col items-center gap-1.5">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <span>All active memberships are healthy and up to date!</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
