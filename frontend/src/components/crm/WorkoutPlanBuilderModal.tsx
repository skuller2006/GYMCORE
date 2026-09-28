import React, { useState } from 'react';
import { X, Dumbbell, Plus, Trash2, AlertCircle, Sparkles } from 'lucide-react';
import { Button } from '../common/Button';
import { api } from '../../services/api';
import { Member, Exercise, WorkoutPlan } from '../../types';

interface WorkoutPlanBuilderModalProps {
  isOpen: boolean;
  members: Member[];
  exercises: Exercise[];
  initialMemberId?: string;
  onClose: () => void;
  onSuccess: (plan: WorkoutPlan) => void;
}

interface PlanDayItem {
  day_name: string;
  day_number: number;
  exercises: {
    exercise_id: string;
    sets: number;
    target_reps?: number;
    target_weight_kg?: number;
    target_duration_seconds?: number;
    rest_period_seconds: number;
  }[];
}

export const WorkoutPlanBuilderModal: React.FC<WorkoutPlanBuilderModalProps> = ({
  isOpen,
  members,
  exercises,
  initialMemberId,
  onClose,
  onSuccess,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    initialMemberId || members[0]?.id || ''
  );
  const [planName, setPlanName] = useState('Machine Strength & Cardio Foundation');
  const [goal, setGoal] = useState('Build muscular endurance on machines & cardio conditioning');
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [days, setDays] = useState<PlanDayItem[]>([
    {
      day_name: 'Day 1 - Chest & Cardio',
      day_number: 1,
      exercises: exercises.slice(0, 2).map((ex) => ({
        exercise_id: ex.id,
        sets: 3,
        target_reps: ex.category === 'cardio' ? undefined : 10,
        target_weight_kg: ex.category === 'cardio' ? undefined : 35,
        target_duration_seconds: ex.category === 'cardio' ? 1200 : undefined,
        rest_period_seconds: 60,
      })),
    },
    {
      day_name: 'Day 2 - Back & Legs',
      day_number: 2,
      exercises: exercises.slice(2, 4).map((ex) => ({
        exercise_id: ex.id,
        sets: 3,
        target_reps: ex.category === 'cardio' ? undefined : 12,
        target_weight_kg: ex.category === 'cardio' ? undefined : 45,
        target_duration_seconds: ex.category === 'cardio' ? 900 : undefined,
        rest_period_seconds: 60,
      })),
    },
  ]);
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddDay = () => {
    const nextNum = days.length + 1;
    setDays([
      ...days,
      {
        day_name: `Day ${nextNum} - Workout`,
        day_number: nextNum,
        exercises: [],
      },
    ]);
    setActiveDayIdx(days.length);
  };

  const handleAddExerciseToCurrentDay = (exerciseId: string) => {
    const ex = exercises.find((e) => e.id === exerciseId);
    if (!ex) return;

    const updated = [...days];
    updated[activeDayIdx].exercises.push({
      exercise_id: ex.id,
      sets: 3,
      target_reps: ex.category === 'cardio' ? undefined : 10,
      target_weight_kg: ex.category === 'cardio' ? undefined : 30,
      target_duration_seconds: ex.category === 'cardio' ? 1200 : undefined,
      rest_period_seconds: 60,
    });
    setDays(updated);
  };

  const handleRemoveExercise = (exIdx: number) => {
    const updated = [...days];
    updated[activeDayIdx].exercises = updated[activeDayIdx].exercises.filter((_, i) => i !== exIdx);
    setDays(updated);
  };

  const applyTemplate = (splitType: string) => {
    if (splitType === 'ppl') {
      setPlanName('Push / Pull / Legs Machine Routine');
      setDaysPerWeek(3);
      setDays([
        {
          day_name: 'Day 1 - Push & Cardio',
          day_number: 1,
          exercises: exercises
            .filter((e) => ['chest', 'shoulders', 'cardio'].includes(e.category))
            .slice(0, 3)
            .map((e) => ({
              exercise_id: e.id,
              sets: 3,
              target_reps: e.category === 'cardio' ? undefined : 10,
              target_weight_kg: e.category === 'cardio' ? undefined : 40,
              target_duration_seconds: e.category === 'cardio' ? 1200 : undefined,
              rest_period_seconds: 60,
            })),
        },
        {
          day_name: 'Day 2 - Pull & Core',
          day_number: 2,
          exercises: exercises
            .filter((e) => ['back', 'arms', 'core'].includes(e.category))
            .slice(0, 3)
            .map((e) => ({
              exercise_id: e.id,
              sets: 3,
              target_reps: 10,
              target_weight_kg: 35,
              rest_period_seconds: 60,
            })),
        },
        {
          day_name: 'Day 3 - Legs & Cardio Burn',
          day_number: 3,
          exercises: exercises
            .filter((e) => ['legs', 'cardio'].includes(e.category))
            .slice(0, 3)
            .map((e) => ({
              exercise_id: e.id,
              sets: 4,
              target_reps: e.category === 'cardio' ? undefined : 12,
              target_weight_kg: e.category === 'cardio' ? undefined : 80,
              target_duration_seconds: e.category === 'cardio' ? 1500 : undefined,
              rest_period_seconds: 75,
            })),
        },
      ]);
      setActiveDayIdx(0);
    } else if (splitType === 'cardio') {
      setPlanName('Cardio & Stamina Conditioning');
      setDaysPerWeek(3);
      const cardioExs = exercises.filter((e) => e.category === 'cardio');
      setDays([
        {
          day_name: 'Day 1 - Treadmill & Bike',
          day_number: 1,
          exercises: cardioExs.slice(0, 2).map((e) => ({
            exercise_id: e.id,
            sets: 1,
            target_duration_seconds: 1200,
            rest_period_seconds: 120,
          })),
        },
        {
          day_name: 'Day 2 - Elliptical & Rower',
          day_number: 2,
          exercises: cardioExs.slice(2, 4).map((e) => ({
            exercise_id: e.id,
            sets: 1,
            target_duration_seconds: 1500,
            rest_period_seconds: 120,
          })),
        },
      ]);
      setActiveDayIdx(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId) {
      setError('Please select a member for this workout plan.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const plan = await api.post<WorkoutPlan>('/workouts/plans', {
        name: planName,
        member_id: selectedMemberId,
        goal,
        days_per_week: daysPerWeek,
        days,
      });

      onSuccess(plan);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create workout plan');
    } finally {
      setIsLoading(false);
    }
  };

  const currentDay = days[activeDayIdx] || days[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-brand-500/10 text-brand-400 border border-brand-500/20">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Workout Plan Builder</h3>
              <p className="text-xs text-slate-400">Design custom machine & cardio splits for members</p>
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

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4 overflow-y-auto flex-1 pr-1">
          {/* Preset Splits Selector */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand-400" />
              <span>Load Machine Split Template:</span>
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => applyTemplate('ppl')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              >
                Push / Pull / Legs
              </button>
              <button
                type="button"
                onClick={() => applyTemplate('cardio')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              >
                Cardio Stamina
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Assign To Member *
              </label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.member_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Plan Title *
              </label>
              <input
                type="text"
                required
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Goal & Instructions
            </label>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Hypertrophy on machine press, cardiovascular endurance"
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Day Schedule Tabs */}
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 overflow-x-auto">
                {days.map((d, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveDayIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      activeDayIdx === idx
                        ? 'bg-brand-600 text-white shadow'
                        : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                    }`}
                  >
                    {d.day_name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
                  title="Add Another Day"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Add exercise selector for current day */}
              <div className="flex items-center gap-2">
                <select
                  id="exercise-select"
                  className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 focus:outline-none"
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAddExerciseToCurrentDay(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                >
                  <option value="" disabled>
                    + Add Exercise from Library
                  </option>
                  {exercises.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Exercises inside Current Day */}
            <div className="space-y-3">
              {currentDay && currentDay.exercises.length > 0 ? (
                currentDay.exercises.map((exItem, exIdx) => {
                  const exMeta = exercises.find((e) => e.id === exItem.exercise_id);
                  const isCardio = exMeta?.category === 'cardio';

                  return (
                    <div
                      key={exIdx}
                      className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white text-sm">{exMeta?.name || 'Exercise'}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {exMeta?.equipment_name || 'Machine'} • {exMeta?.target_muscle_group}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <label className="text-slate-400">Sets:</label>
                          <input
                            type="number"
                            min="1"
                            max="10"
                            value={exItem.sets}
                            onChange={(e) => {
                              const updated = [...days];
                              updated[activeDayIdx].exercises[exIdx].sets = Number(e.target.value);
                              setDays(updated);
                            }}
                            className="w-14 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-center text-white"
                          />
                        </div>

                        {!isCardio ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <label className="text-slate-400">Target Reps:</label>
                              <input
                                type="number"
                                min="1"
                                value={exItem.target_reps || 10}
                                onChange={(e) => {
                                  const updated = [...days];
                                  updated[activeDayIdx].exercises[exIdx].target_reps = Number(e.target.value);
                                  setDays(updated);
                                }}
                                className="w-16 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-center text-white"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <label className="text-slate-400">Weight (kg):</label>
                              <input
                                type="number"
                                step="2.5"
                                value={exItem.target_weight_kg || 0}
                                onChange={(e) => {
                                  const updated = [...days];
                                  updated[activeDayIdx].exercises[exIdx].target_weight_kg = Number(e.target.value);
                                  setDays(updated);
                                }}
                                className="w-16 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-center text-white font-mono"
                              />
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <label className="text-slate-400">Duration (mins):</label>
                            <input
                              type="number"
                              min="1"
                              value={Math.round((exItem.target_duration_seconds || 1200) / 60)}
                              onChange={(e) => {
                                const updated = [...days];
                                updated[activeDayIdx].exercises[exIdx].target_duration_seconds =
                                  Number(e.target.value) * 60;
                                setDays(updated);
                              }}
                              className="w-16 px-2 py-1 bg-slate-950 border border-slate-800 rounded text-center text-white font-mono"
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(exIdx)}
                          className="p-1 rounded text-slate-500 hover:text-rose-400 transition-colors ml-2"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-6 text-center text-xs text-slate-500">
                  No exercises added to {currentDay?.day_name} yet. Pick an exercise above to build the schedule.
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3 flex-shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Save & Assign Workout Plan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
