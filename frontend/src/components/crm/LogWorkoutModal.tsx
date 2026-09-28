import React, { useState } from 'react';
import { X, Dumbbell, Plus, Trash2, AlertCircle } from 'lucide-react';
import { Button } from '../common/Button';
import { api } from '../../services/api';
import { Exercise, WorkoutLog } from '../../types';

interface LogWorkoutModalProps {
  isOpen: boolean;
  memberId: string;
  exercises: Exercise[];
  initialExerciseId?: string;
  onClose: () => void;
  onSuccess: (log: WorkoutLog) => void;
}

interface SetEntry {
  set_number: number;
  reps?: number;
  weight_kg?: number;
  duration_minutes?: number;
  incline?: number;
}

export const LogWorkoutModal: React.FC<LogWorkoutModalProps> = ({
  isOpen,
  memberId,
  exercises,
  initialExerciseId,
  onClose,
  onSuccess,
}) => {
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    initialExerciseId || exercises[0]?.id || ''
  );
  const [sets, setSets] = useState<SetEntry[]>([
    { set_number: 1, reps: 10, weight_kg: 35 },
    { set_number: 2, reps: 10, weight_kg: 40 },
    { set_number: 3, reps: 8, weight_kg: 45 },
  ]);
  const [logDate, setLogDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentExercise = exercises.find((e) => e.id === selectedExerciseId) || exercises[0];
  const isCardio = currentExercise?.category === 'cardio';

  const handleAddSet = () => {
    const nextNum = sets.length + 1;
    const lastSet = sets[sets.length - 1];
    setSets([
      ...sets,
      {
        set_number: nextNum,
        reps: lastSet?.reps || 10,
        weight_kg: lastSet?.weight_kg || 40,
        duration_minutes: lastSet?.duration_minutes || 20,
        incline: lastSet?.incline || 0,
      },
    ]);
  };

  const handleRemoveSet = (idx: number) => {
    if (sets.length <= 1) return;
    setSets(sets.filter((_, i) => i !== idx).map((s, i) => ({ ...s, set_number: i + 1 })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const payloadSets = sets.map((s) => ({
      set_number: s.set_number,
      reps: !isCardio ? s.reps : undefined,
      weight_kg: !isCardio ? s.weight_kg : undefined,
      duration_seconds: isCardio && s.duration_minutes ? s.duration_minutes * 60 : undefined,
      incline: isCardio ? s.incline : undefined,
    }));

    try {
      const log = await api.post<WorkoutLog>('/workouts/logs', {
        member_id: memberId,
        exercise_id: currentExercise.id,
        log_date: logDate,
        notes: notes || undefined,
        sets: payloadSets,
      });

      onSuccess(log);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to log workout session');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Log Workout Session</h3>
              <p className="text-xs text-slate-400">Record machine sets, weights, repetitions, or cardio duration</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center gap-2.5 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Exercise *
              </label>
              <select
                value={selectedExerciseId}
                onChange={(e) => setSelectedExerciseId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.category})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Date Completed *
              </label>
              <input
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Sets Recording Table */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                {isCardio ? 'Cardio Intervals' : 'Exercise Sets'}
              </span>
              <Button type="button" variant="outline" size="sm" onClick={handleAddSet} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Add Set
              </Button>
            </div>

            <div className="space-y-2">
              {sets.map((st, idx) => (
                <div key={idx} className="flex items-center gap-3 text-xs">
                  <span className="w-12 text-slate-400 font-bold">Set {st.set_number}</span>

                  {!isCardio ? (
                    <>
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.5"
                          value={st.weight_kg || 0}
                          onChange={(e) => {
                            const updated = [...sets];
                            updated[idx].weight_kg = Number(e.target.value);
                            setSets(updated);
                          }}
                          placeholder="Weight"
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-center text-white font-mono"
                        />
                        <span className="text-slate-500">kg</span>
                      </div>
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          value={st.reps || 10}
                          onChange={(e) => {
                            const updated = [...sets];
                            updated[idx].reps = Number(e.target.value);
                            setSets(updated);
                          }}
                          placeholder="Reps"
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-center text-white"
                        />
                        <span className="text-slate-500">reps</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          value={st.duration_minutes || 20}
                          onChange={(e) => {
                            const updated = [...sets];
                            updated[idx].duration_minutes = Number(e.target.value);
                            setSets(updated);
                          }}
                          placeholder="Duration"
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-center text-white font-mono"
                        />
                        <span className="text-slate-500">mins</span>
                      </div>
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.5"
                          value={st.incline || 0}
                          onChange={(e) => {
                            const updated = [...sets];
                            updated[idx].incline = Number(e.target.value);
                            setSets(updated);
                          }}
                          placeholder="Incline %"
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-center text-white font-mono"
                        />
                        <span className="text-slate-500">% inc</span>
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveSet(idx)}
                    disabled={sets.length <= 1}
                    className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Personal Training Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Smooth cadence, increased weight on 3rd set"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Save Workout Log
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
