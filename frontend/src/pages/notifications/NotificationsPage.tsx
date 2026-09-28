import React, { useState, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  Clock,
  AlertTriangle,
  Receipt,
  Dumbbell,
  Settings,
  ShieldCheck,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';
import { NotificationItem, NotificationPreference } from '../../types';
import { formatDate } from '../../utils/format';
import { Link } from 'react-router-dom';

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'membership_expiry' | 'payment'>('all');
  const [preferences, setPreferences] = useState<NotificationPreference | null>(null);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState<boolean>(false);
  const [prefSuccess, setPrefSuccess] = useState<boolean>(false);

  const loadNotifications = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeTab === 'unread') params.append('unread_only', 'true');
      else if (activeTab !== 'all') params.append('notification_type', activeTab);

      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get<{
        items: NotificationItem[];
        unread_count: number;
        total_count: number;
      }>(`/notifications${qs}`);

      setNotifications(data.items);
      setUnreadCount(data.unread_count);

      // Also fetch preferences once
      if (!preferences) {
        const prefData = await api.get<NotificationPreference>('/notifications/preferences');
        setPreferences(prefData);
      }
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [activeTab]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications as read', err);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preferences) return;
    setIsSavingPrefs(true);
    setPrefSuccess(false);
    try {
      const updated = await api.patch<NotificationPreference>('/notifications/preferences', {
        email_enabled: preferences.email_enabled,
        sms_enabled: preferences.sms_enabled,
        in_app_enabled: preferences.in_app_enabled,
        expiry_reminder_days: preferences.expiry_reminder_days,
      });
      setPreferences(updated);
      setPrefSuccess(true);
      setTimeout(() => setPrefSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save notification preferences', err);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'membership_expiry':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'payment':
        return <Receipt className="w-4 h-4 text-emerald-400" />;
      case 'workout':
        return <Dumbbell className="w-4 h-4 text-brand-400" />;
      default:
        return <Bell className="w-4 h-4 text-blue-400" />;
    }
  };

  const getTypeStyle = (type: string) => {
    switch (type) {
      case 'membership_expiry':
        return 'bg-amber-500/10 border-amber-500/20';
      case 'payment':
        return 'bg-emerald-500/10 border-emerald-500/20';
      case 'workout':
        return 'bg-brand-500/10 border-brand-500/20';
      default:
        return 'bg-blue-500/10 border-blue-500/20';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-white tracking-tight">System & Alerts</h2>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-brand-500 text-slate-950 font-bold text-xs">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Automated membership expiry warnings, payment receipts, and delivery logs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Settings className="w-4 h-4" />}
            onClick={() => setShowSettings(!showSettings)}
          >
            {showSettings ? 'Hide Delivery Settings' : 'Notification Settings'}
          </Button>
          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<CheckCheck className="w-4 h-4" />}
              onClick={handleMarkAllAsRead}
            >
              Mark All as Read
            </Button>
          )}
        </div>
      </div>

      {/* Notification Delivery Preferences Settings Panel */}
      {showSettings && preferences && (
        <form
          onSubmit={handleSavePreferences}
          className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-brand-400" />
              <h3 className="font-semibold text-white text-base">Delivery Channels & Expiry Schedule</h3>
            </div>
            {prefSuccess && (
              <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Preferences saved!
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.in_app_enabled}
                onChange={(e) =>
                  setPreferences({ ...preferences, in_app_enabled: e.target.checked })
                }
                className="w-4 h-4 text-brand-500 rounded bg-slate-900 border-slate-700"
              />
              <span className="text-sm text-slate-200">In-App Alerts</span>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.email_enabled}
                onChange={(e) =>
                  setPreferences({ ...preferences, email_enabled: e.target.checked })
                }
                className="w-4 h-4 text-brand-500 rounded bg-slate-900 border-slate-700"
              />
              <span className="text-sm text-slate-200">Email Notifications</span>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.sms_enabled}
                onChange={(e) =>
                  setPreferences({ ...preferences, sms_enabled: e.target.checked })
                }
                className="w-4 h-4 text-brand-500 rounded bg-slate-900 border-slate-700"
              />
              <span className="text-sm text-slate-200">SMS Reminders</span>
            </label>
          </div>

          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Automated Subscription Expiry Reminders (Days Before End Date):
            </label>
            <div className="flex gap-2">
              {[7, 3, 1, 0].map((day) => (
                <span
                  key={day}
                  className="px-3 py-1 rounded bg-slate-800 border border-slate-700 text-xs font-mono text-brand-400"
                >
                  {day === 0 ? 'Day of Expiry (0d)' : `${day} Days Prior`}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Scheduled Celery Beat task scans member expiry dates every 24 hours at midnight.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" size="sm" isLoading={isSavingPrefs}>
              Update Preferences
            </Button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-3 transition-colors relative ${
            activeTab === 'all'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          All Notifications
        </button>
        <button
          onClick={() => setActiveTab('unread')}
          className={`pb-3 transition-colors relative ${
            activeTab === 'unread'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Unread {unreadCount > 0 && `(${unreadCount})`}
        </button>
        <button
          onClick={() => setActiveTab('membership_expiry')}
          className={`pb-3 transition-colors relative ${
            activeTab === 'membership_expiry'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Expiry Warnings
        </button>
        <button
          onClick={() => setActiveTab('payment')}
          className={`pb-3 transition-colors relative ${
            activeTab === 'payment'
              ? 'text-brand-400 font-semibold border-b-2 border-brand-500'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Payment Receipts
        </button>
      </div>

      {/* Notifications List */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800 shadow-md overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-sm flex flex-col items-center gap-2">
            <CheckCircle className="w-8 h-8 text-slate-600" />
            <span>No notifications found in this view.</span>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && handleMarkAsRead(n.id)}
              className={`p-4 flex items-start gap-4 transition-colors cursor-pointer ${
                n.is_read ? 'hover:bg-slate-850/40 opacity-80' : 'bg-slate-850/70 hover:bg-slate-800/80 border-l-4 border-l-brand-500'
              }`}
            >
              <div className={`p-2.5 rounded-lg border ${getTypeStyle(n.type)} mt-0.5`}>
                {getTypeIcon(n.type)}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <h4 className={`text-sm font-semibold ${n.is_read ? 'text-slate-200' : 'text-white'}`}>
                      {n.title}
                    </h4>
                    {!n.is_read && (
                      <span className="w-2 h-2 rounded-full bg-brand-400 inline-block" />
                    )}
                  </div>
                  <span className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {formatDate(n.created_at)}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.message}</p>
                {n.link && (
                  <div className="mt-2">
                    <Link
                      to={n.link}
                      className="inline-flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300 font-medium"
                    >
                      <span>Take Action</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
