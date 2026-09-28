import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Dumbbell,
  UserCheck,
  Receipt,
  Wallet,
  Bell,
  FileBarChart,
  Settings,
  Sparkles,
  User,
  Activity,
  History,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
}

export const Sidebar: React.FC = () => {
  const { user, isMember } = useAuth();

  // Admin and Staff Navigation (Strictly NO Attendance, Equipment, Maintenance, or Classes)
  const staffNavItems: NavItem[] = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Members', href: '/members', icon: Users },
    { name: 'Memberships', href: '/memberships', icon: CreditCard },
    { name: 'Workout Management', href: '/workouts', icon: Dumbbell },
    { name: 'Trainers', href: '/trainers', icon: UserCheck },
    { name: 'Payments & Billing', href: '/payments', icon: Receipt },
    { name: 'Expenses', href: '/expenses', icon: Wallet },
    { name: 'Notifications', href: '/notifications', icon: Bell },
    { name: 'Reports', href: '/reports', icon: FileBarChart },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  // Member Portal Navigation
  const memberNavItems: NavItem[] = [
    { name: 'My Dashboard', href: '/portal', icon: LayoutDashboard },
    { name: 'My Profile', href: '/portal/profile', icon: User },
    { name: 'My Membership', href: '/portal/membership', icon: CreditCard },
    { name: 'My Workouts', href: '/portal/workouts', icon: Dumbbell },
    { name: 'My Progress', href: '/portal/progress', icon: Activity },
    { name: 'Payments & Receipts', href: '/portal/payments', icon: Receipt },
    { name: 'Notifications', href: '/portal/notifications', icon: Bell },
    { name: 'Settings', href: '/portal/settings', icon: Settings },
  ];

  const items = isMember ? memberNavItems : staffNavItems;

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col flex-shrink-0 z-20">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-brand-500/20">
          <Dumbbell className="w-5 h-5 text-slate-950 font-extrabold" />
        </div>
        <div>
          <span className="font-extrabold text-lg tracking-wider text-white">GYM<span className="text-brand-500">CORE</span></span>
          <span className="block text-[10px] uppercase tracking-widest text-slate-400 font-semibold">
            {isMember ? 'Member Portal' : 'CRM & Management'}
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Main Navigation
        </div>
        {items.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            end={item.href === '/' || item.href === '/portal'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-brand-600/15 text-brand-400 border border-brand-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/80'
              }`
            }
          >
            <item.icon className="w-4 h-4 flex-shrink-0" />
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* User profile snippet at sidebar bottom */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-900/40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-brand-400">
            {user?.full_name?.charAt(0) || 'U'}
          </div>
          <div className="overflow-hidden flex-1">
            <div className="text-xs font-semibold text-white truncate">{user?.full_name}</div>
            <div className="text-[11px] text-slate-400 capitalize truncate">
              {user?.roles?.join(', ')}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
