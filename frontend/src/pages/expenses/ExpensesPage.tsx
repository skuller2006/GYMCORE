import React, { useState, useEffect } from 'react';
import { Wallet, Plus, Search, Filter, Calendar, Trash2, Tag, IndianRupee, Layers } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { StatCard } from '../../components/common/StatCard';
import { RecordExpenseModal } from '../../components/crm/RecordExpenseModal';
import { api } from '../../services/api';
import { Expense, ExpenseCategory, ExpenseSummary } from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';

export const ExpensesPage: React.FC = () => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Load categories
      const cats = await api.get<ExpenseCategory[]>('/expenses/categories');
      setCategories(cats);

      // Build expense query
      const params = new URLSearchParams();
      if (selectedCategory !== 'all') params.append('category_id', selectedCategory);
      if (search.trim()) params.append('search', search.trim());
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const expList = await api.get<Expense[]>(`/expenses${qs}`);
      setExpenses(expList);

      // Load summary
      const sum = await api.get<ExpenseSummary>(`/expenses/summary${qs}`);
      setSummary(sum);
    } catch (err) {
      console.error('Failed to load expenses data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedCategory, startDate, endDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleExpenseCreated = (newExp: Expense) => {
    setExpenses((prev) => [newExp, ...prev]);
    loadData();
  };

  const handleArchiveExpense = async (id: string) => {
    if (!window.confirm('Are you sure you want to archive this operating expense record?')) return;
    try {
      await api.delete(`/expenses/${id}`);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to archive expense');
    }
  };

  // Top category
  const topCategory = summary?.by_category?.[0];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Operating Expenses</h2>
          <p className="text-sm text-slate-400 mt-1">
            Track operational costs, rent, commercial power, staff remuneration, and general supplies
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setIsModalOpen(true)}
        >
          Record Expense
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Operating Expenses"
          value={formatCurrency(summary?.total_amount_paise || 0)}
          subtitle={`${summary?.total_count || 0} recorded transactions`}
          icon={Wallet}
          iconColor="text-purple-400 bg-purple-500/10 border-purple-500/20"
        />
        <StatCard
          title="Primary Cost Driver"
          value={topCategory ? topCategory.category_name : 'None'}
          subtitle={topCategory ? formatCurrency(topCategory.total_amount_paise) : 'No entries'}
          icon={Tag}
          iconColor="text-brand-400 bg-brand-500/10 border-brand-500/20"
        />
        <StatCard
          title="Active Categories"
          value={categories.length.toString()}
          subtitle="Premises, utilities & overheads"
          icon={Layers}
          iconColor="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expense description or vendor..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range Inputs */}
          <input
            type="date"
            title="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <span className="text-slate-600 text-xs hidden sm:inline">to</span>
          <input
            type="date"
            title="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
          />

          {(startDate || endDate || search || selectedCategory !== 'all') && (
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setSearch('');
                setSelectedCategory('all');
              }}
              className="text-xs text-slate-400 hover:text-white px-2 py-1"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/70 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Expense Description</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Vendor / Payee</th>
                <th className="px-5 py-3.5">Method</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Loading expense records...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No operating expenses found matching criteria. Click "Record Expense" to add one.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-850/50 transition-colors">
                    <td className="px-5 py-4 font-medium text-white">
                      <div>{exp.description}</div>
                      {exp.receipt_url && (
                        <a
                          href={exp.receipt_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-brand-400 hover:underline"
                        >
                          View Receipt ↗
                        </a>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 text-xs border border-slate-700">
                        {exp.category?.name || 'Operating'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {exp.vendor || <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-5 py-4">
                      <span className="capitalize text-xs font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
                        {exp.payment_method?.replace('_', ' ') || 'cash'}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-bold text-white whitespace-nowrap">
                      {formatCurrency(exp.amount_paise)}
                    </td>
                    <td className="px-5 py-4 text-xs font-mono text-slate-400 whitespace-nowrap">
                      {formatDate(exp.expense_date)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleArchiveExpense(exp.id)}
                        title="Archive expense"
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Expense Modal */}
      <RecordExpenseModal
        isOpen={isModalOpen}
        categories={categories}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleExpenseCreated}
      />
    </div>
  );
};
