import React from 'react';

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
  warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
  danger: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
  info: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  neutral: 'bg-slate-700/30 text-slate-300 border border-slate-700/50',
  purple: 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
};

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', className = '' }) => {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium tracking-wide uppercase ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const norm = status.toLowerCase();
  if (norm === 'active' || norm === 'paid' || norm === 'completed') {
    return <Badge variant="success">{status.replace('_', ' ')}</Badge>;
  }
  if (norm === 'expiring_soon' || norm === 'pending' || norm === 'partially_paid') {
    return <Badge variant="warning">{status.replace('_', ' ')}</Badge>;
  }
  if (norm === 'expired' || norm === 'failed' || norm === 'cancelled' || norm === 'overdue') {
    return <Badge variant="danger">{status.replace('_', ' ')}</Badge>;
  }
  if (norm === 'frozen') {
    return <Badge variant="info">Frozen</Badge>;
  }
  return <Badge variant="neutral">{status.replace('_', ' ')}</Badge>;
};
