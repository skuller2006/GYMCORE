import React, { useState, useEffect } from 'react';
import { Dumbbell, Plus, Search, Filter, Calendar, RefreshCw, UserCheck, Shield } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { Exercise, WorkoutPlan, Member } from '../../types';
import { api } from '../../services/api';
import { AddExerciseModal } from '../../components/crm/AddExerciseModal';
import { WorkoutPlanBuilderModal } from '../../components/crm/WorkoutPlanBuilderModal';
import { formatDate } from '../../utils/format';

export const WorkoutsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'exercises' | 'plans'>('exercises');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Modals
  const [isAddExerciseOpen, setIsAddExerciseOpen] = useState(false);
  const [isPlanBuilderOpen, setIsPlanBuilderOpen] = useState(false);

  const fetchExercises = async () => {
    setIsLoading(true);
    try {
      const url = categoryFilter !== 'all' ? `/workouts/exercises?category=${categoryFilter}` : '/workouts/exercises';
      const data = await api.get<Exercise[]>(url);
      setExercises(data);
    } catch (err) {
      console.error('Failed to load exercises', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const data = await api.get<WorkoutPlan[]>('/workouts/plans');
      setPlans(data);
    } catch (err) {
      console.error('Failed to load workout plans', err);
    }
  };

  const fetchMembers = async () => {
    try {
      const data = await api.get<{ items: Member[] }>('/members?page_size=100');
      setMembers(data.items);
    } catch (err) {
      console.error('Failed to load members', err);
    }
  };

  useEffect(() => {
    fetchExercises();
    fetchPlans();
    fetchMembers();
  }, [categoryFilter]);

  const filteredExercises = exercises.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      (e.target_muscle_group && e.target_muscle_group.toLowerCase().includes(search.toLowerCase())) ||
      (e.equipment_name && e.equipment_name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Workout Management</h2>
          <p className="text-sm text-slate-400 mt-1">
            Machine exercise catalog, structured routine builder, and client assignments
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsPlanBuilderOpen(true)}
            leftIcon={<Calendar className="w-4 h-4" />}
          >
            Create Workout Plan
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddExerciseOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Exercise
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 gap-6">
        <button
          onClick={() => setActiveTab('exercises')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'exercises'
              ? 'border-brand-500 text-brand-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Dumbbell className="w-4 h-4" />
          <span>Exercise Library ({exercises.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('plans')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            activeTab === 'plans'
              ? 'border-brand-500 text-brand-400'
              : 'border-transparent text-slate-400 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Assigned Member Plans ({plans.length})</span>
        </button>
      </div>

      {/* TAB 1: EXERCISE LIBRARY */}
      {activeTab === 'exercises' && (
        <div className="space-y-5">
          {/* Filter and Search Bar */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search exercise, muscle, or machine..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-sm text-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="all">All Muscle Groups</option>
                <option value="chest">Chest</option>
                <option value="back">Back</option>
                <option value="shoulders">Shoulders</option>
                <option value="arms">Arms</option>
                <option value="legs">Legs</option>
                <option value="core">Core</option>
                <option value="cardio">Cardio</option>
                <option value="full_body">Full Body</option>
              </select>
              <Button variant="ghost" size="sm" onClick={fetchExercises} title="Refresh Exercises">
                <RefreshCw className="w-4 h-4 text-slate-400" />
              </Button>
            </div>
          </div>

          {/* Exercise Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : filteredExercises.length === 0 ? (
            <div className="p-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-xl">
              <Dumbbell className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h4 className="text-base font-bold text-white">No exercises match filter</h4>
              <p className="text-xs text-slate-500 mt-1">Adjust filters or add a new machine exercise.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredExercises.map((ex) => (
                <div
                  key={ex.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-all shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20 uppercase tracking-wide">
                        {ex.category}
                      </span>
                      <span className="text-xs text-slate-400 capitalize">{ex.difficulty_level}</span>
                    </div>

                    <h3 className="text-base font-bold text-white mt-3">{ex.name}</h3>

                    {ex.target_muscle_group && (
                      <div className="mt-2 text-xs text-slate-400">
                        <span className="text-slate-300 font-medium">Target:</span> {ex.target_muscle_group}
                      </div>
                    )}

                    {ex.equipment_name && (
                      <div className="mt-1 text-xs text-slate-400">
                        <span className="text-slate-300 font-medium">Machine:</span> {ex.equipment_name}
                      </div>
                    )}

                    {ex.instructions && (
                      <p className="mt-2.5 text-xs text-slate-400 line-clamp-2 italic">
                        "{ex.instructions}"
                      </p>
                    )}
                  </div>

                  {ex.safety_instructions && (
                    <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-amber-400/90 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">{ex.safety_instructions}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ASSIGNED WORKOUT PLANS */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          {plans.length === 0 ? (
            <div className="p-12 text-center text-slate-400 bg-slate-900 border border-slate-800 rounded-xl">
              <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h4 className="text-base font-bold text-white">No workout plans assigned yet</h4>
              <p className="text-xs text-slate-500 mt-1">Use the Plan Builder to assign a custom routine to a gym member.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {plans.map((p) => (
                <div key={p.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-bold text-white text-base">{p.name}</div>
                      <div className="text-xs text-brand-400 font-medium mt-0.5">
                        Assigned to: <strong className="text-white">{p.member_name || 'Member'}</strong>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-brand-500/10 text-brand-400 border border-brand-500/20 text-xs font-semibold">
                      {p.days_per_week} Days / Week
                    </span>
                  </div>

                  {p.goal && (
                    <p className="text-xs text-slate-400">
                      <strong className="text-slate-300">Goal:</strong> {p.goal}
                    </p>
                  )}

                  {/* Days & Exercises List */}
                  <div className="space-y-2 border-t border-slate-800 pt-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                      Routine Schedule:
                    </span>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {p.days && p.days.map((d) => (
                        <div key={d.id} className="p-2.5 rounded-lg bg-slate-950 border border-slate-850 text-xs space-y-1">
                          <div className="font-bold text-slate-200">{d.day_name}</div>
                          <ul className="text-slate-400 space-y-0.5 list-disc list-inside">
                            {d.exercises && d.exercises.map((e) => (
                              <li key={e.id}>
                                {e.exercise?.name || 'Exercise'} — {e.sets} sets{' '}
                                {e.target_reps ? `× ${e.target_reps} reps` : ''}
                                {e.target_weight_kg ? ` @ ${e.target_weight_kg} kg` : ''}
                                {e.target_duration_seconds ? ` (${Math.round(e.target_duration_seconds / 60)} mins)` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <AddExerciseModal
        isOpen={isAddExerciseOpen}
        onClose={() => setIsAddExerciseOpen(false)}
        onSuccess={() => fetchExercises()}
      />

      <WorkoutPlanBuilderModal
        isOpen={isPlanBuilderOpen}
        members={members}
        exercises={exercises}
        onClose={() => setIsPlanBuilderOpen(false)}
        onSuccess={() => {
          fetchPlans();
          setActiveTab('plans');
        }}
      />
    </div>
  );
};
