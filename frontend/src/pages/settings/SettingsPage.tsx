import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  Building,
  Clock,
  Receipt,
  CheckCircle,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';

export const SettingsPage: React.FC = () => {
  const [profile, setProfile] = useState({
    name: 'GYMCORE Fitness Center',
    tagline: 'Precision Cardio & Machine Conditioning',
    address: 'Plot 42, Silicon Valley High Street, Financial District',
    city: 'Hyderabad',
    phone: '+91 98765 43210',
    email: 'contact@gymcore.local',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    tax_identifier: '36AAAAA0000A1Z5',
    tax_rate_percent: 18,
  });

  const [rules, setRules] = useState({
    allow_early_renewal: true,
    early_renewal_default_start: 'expiry_date',
    max_freeze_days_per_year: 30,
    min_freeze_duration_days: 7,
    extend_expiry_on_freeze: true,
    expiry_reminder_days: [7, 3, 1, 0],
  });

  const [invoiceConfig, setInvoiceConfig] = useState({
    prefix: 'GC-INV-',
    next_number: 1001,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      setIsLoading(true);
      try {
        const res = await api.get<any>('/settings');
        if (res.gym_profile) setProfile((p) => ({ ...p, ...res.gym_profile }));
        if (res.membership_rules) setRules((r) => ({ ...r, ...res.membership_rules }));
        if (res.invoice_config) setInvoiceConfig((c) => ({ ...c, ...res.invoice_config }));
      } catch (err: any) {
        console.error('Failed to load settings', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await api.patch('/settings', {
        gym_profile: profile,
        membership_rules: rules,
        invoice_config: invoiceConfig,
      });

      setSuccessMsg('Gym business settings and operational policies updated successfully!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">System Settings & Profile</h2>
          <p className="text-sm text-slate-400 mt-1">
            Configure gym business profile, tax rates, GST identifiers, and membership freeze policies
          </p>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          isLoading={isSaving}
          leftIcon={<Save className="w-4 h-4" />}
        >
          Save Settings
        </Button>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-2.5">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gym Business Profile */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
            <Building className="w-5 h-5 text-brand-400" />
            <h3 className="font-semibold text-white text-base">Gym Business Profile</h3>
          </div>

          <div className="space-y-3.5 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Facility Name
              </label>
              <input
                type="text"
                required
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Tagline / Operational Focus
              </label>
              <input
                type="text"
                value={profile.tagline}
                onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Business Phone
                </label>
                <input
                  type="text"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Business Email
                </label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Premises Address
              </label>
              <input
                type="text"
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Currency
                </label>
                <input
                  type="text"
                  disabled
                  value="INR (₹) — Integer Paise"
                  className="w-full px-3 py-2 bg-slate-950/60 border border-slate-800/80 rounded-lg text-slate-500 text-sm font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* GST & Invoicing Configuration */}
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
              <Receipt className="w-5 h-5 text-emerald-400" />
              <h3 className="font-semibold text-white text-base">Invoicing & Tax Configuration</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  GSTIN / Tax Identifier
                </label>
                <input
                  type="text"
                  value={profile.tax_identifier || ''}
                  onChange={(e) => setProfile({ ...profile, tax_identifier: e.target.value })}
                  placeholder="e.g. 36AAAAA0000A1Z5"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  GST Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="28"
                  value={profile.tax_rate_percent}
                  onChange={(e) => setProfile({ ...profile, tax_rate_percent: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Invoice Number Prefix
                </label>
                <input
                  type="text"
                  value={invoiceConfig.prefix}
                  onChange={(e) => setInvoiceConfig({ ...invoiceConfig, prefix: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Next Invoice Sequence #
                </label>
                <input
                  type="number"
                  min="1000"
                  value={invoiceConfig.next_number}
                  onChange={(e) => setInvoiceConfig({ ...invoiceConfig, next_number: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>

          {/* Membership & Freeze Rules */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-md space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
              <Clock className="w-5 h-5 text-amber-400" />
              <h3 className="font-semibold text-white text-base">Membership & Freeze Policies</h3>
            </div>

            <div className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Max Freeze Days / Year
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={rules.max_freeze_days_per_year}
                    onChange={(e) => setRules({ ...rules, max_freeze_days_per_year: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Min Freeze Duration (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={rules.min_freeze_duration_days}
                    onChange={(e) => setRules({ ...rules, min_freeze_duration_days: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rules.extend_expiry_on_freeze}
                    onChange={(e) => setRules({ ...rules, extend_expiry_on_freeze: e.target.checked })}
                    className="w-4 h-4 rounded text-brand-500 bg-slate-950 border-slate-800"
                  />
                  <span className="text-xs text-slate-300">
                    Automatically extend subscription end date by frozen days
                  </span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rules.allow_early_renewal}
                    onChange={(e) => setRules({ ...rules, allow_early_renewal: e.target.checked })}
                    className="w-4 h-4 rounded text-brand-500 bg-slate-950 border-slate-800"
                  />
                  <span className="text-xs text-slate-300">
                    Allow early membership renewals before current expiration
                  </span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
