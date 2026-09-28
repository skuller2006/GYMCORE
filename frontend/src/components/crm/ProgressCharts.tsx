import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { Activity, Trophy, TrendingUp, Dumbbell } from 'lucide-react';
import { formatDate } from '../../utils/format';

interface PersonalRecordItem {
  exercise_name: string;
  category: string;
  max_weight_kg?: number;
  max_reps?: number;
  achieved_date?: string;
}

interface ProgressChartsProps {
  records: PersonalRecordItem[];
  weightPoints: { date: string; max_weight_kg: number; reps?: number }[];
  cardioPoints: { date: string; duration_minutes: number; distance_km?: number }[];
  totalSessions: number;
}

export const ProgressCharts: React.FC<ProgressChartsProps> = ({
  records,
  weightPoints,
  cardioPoints,
  totalSessions,
}) => {
  const [chartType, setChartType] = useState<'weight' | 'cardio'>('weight');

  const hasWeightData = weightPoints && weightPoints.length > 0;
  const hasCardioData = cardioPoints && cardioPoints.length > 0;

  return (
    <div className="space-y-6">
      {/* Top PR Highlights */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h4 className="text-sm font-bold text-white uppercase tracking-wider">
            Personal Records (PRs)
          </h4>
        </div>

        {records.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {records.map((r, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center"
              >
                <div>
                  <div className="text-xs font-bold text-white truncate max-w-[140px]">
                    {r.exercise_name}
                  </div>
                  <div className="text-[10px] text-slate-500 capitalize mt-0.5">{r.category}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold text-brand-400 font-mono">
                    {r.max_weight_kg ? `${r.max_weight_kg} kg` : `${r.max_reps} reps`}
                  </div>
                  <div className="text-[10px] text-slate-400">{formatDate(r.achieved_date)}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-500">
            No personal records logged yet. Complete and log machine sets to record personal bests.
          </div>
        )}
      </div>

      {/* Interactive Progression Trend Charts */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
          <div>
            <h4 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-400" />
              <span>Performance Progression History</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              {totalSessions} verified training sessions on record
            </p>
          </div>

          <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
            <button
              onClick={() => setChartType('weight')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                chartType === 'weight'
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Machine Weight (kg)
            </button>
            <button
              onClick={() => setChartType('cardio')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                chartType === 'cardio'
                  ? 'bg-brand-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Cardio Duration (mins)
            </button>
          </div>
        </div>

        {/* Chart View */}
        <div className="h-64 w-full">
          {chartType === 'weight' ? (
            hasWeightData ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightPoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="date"
                    stroke="#64748b"
                    fontSize={11}
                    tickFormatter={(val) => formatDate(val)}
                  />
                  <YAxis stroke="#64748b" fontSize={11} unit=" kg" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="max_weight_kg"
                    name="Max Weight (kg)"
                    stroke="#22c55e"
                    strokeWidth={2.5}
                    dot={{ fill: '#22c55e', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
                <Dumbbell className="w-8 h-8 text-slate-700 mb-2" />
                <span>No strength/machine progression points recorded yet.</span>
              </div>
            )
          ) : hasCardioData ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cardioPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(val) => formatDate(val)}
                />
                <YAxis stroke="#64748b" fontSize={11} unit=" m" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="duration_minutes"
                  name="Cardio Duration (mins)"
                  stroke="#38bdf8"
                  fill="#38bdf8"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs">
              <Activity className="w-8 h-8 text-slate-700 mb-2" />
              <span>No cardio workout progression points recorded yet.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
