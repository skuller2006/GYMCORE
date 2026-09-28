import React, { useState, useEffect } from 'react';
import { UserCheck, Plus, Mail, Phone, Dumbbell, RefreshCw } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { api } from '../../services/api';

interface TrainerItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  spec: string;
  clients: number;
}

export const TrainersPage: React.FC = () => {
  const [trainers, setTrainers] = useState<TrainerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchTrainers = async () => {
    setIsLoading(true);
    try {
      const data = await api.get<TrainerItem[]>('/trainers');
      setTrainers(data || []);
    } catch (err) {
      console.error('Failed to load trainers', err);
      setTrainers([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-white tracking-tight">Fitness Trainers</h2>
            <button
              onClick={fetchTrainers}
              disabled={isLoading}
              title="Refresh"
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-400' : ''}`} />
            </button>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Manage fitness trainers, client allocations, and specialty profiles
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-slate-500 text-sm">Loading trainers...</div>
      ) : trainers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {trainers.map((t) => (
            <div
              key={t.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-md flex justify-between items-center"
            >
              <div>
                <div className="font-bold text-white text-base">{t.name}</div>
                <div className="text-xs text-brand-400 font-medium mt-0.5">{t.spec}</div>
                <div className="mt-3 text-xs text-slate-400 space-y-1">
                  <div>Email: {t.email}</div>
                  {t.phone && <div>Phone: {t.phone}</div>}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-white">{t.clients}</div>
                <div className="text-[11px] text-slate-400">Assigned Clients</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-500 text-xs flex flex-col items-center gap-2">
          <UserCheck className="w-8 h-8 text-slate-700" />
          <p className="text-slate-400 font-medium">No registered trainers found</p>
          <p className="text-slate-500 max-w-xs">
            Staff members with the "trainer" role will automatically appear here.
          </p>
        </div>
      )}
    </div>
  );
};

