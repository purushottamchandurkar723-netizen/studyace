import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { BookOpen, Check, Sparkles, GraduationCap } from 'lucide-react';
import { cn } from '../lib/utils';

interface ClassOnboardingGateProps {
  onComplete: () => void;
  showToast: (msg: string) => void;
}

const CLASSES = [
  { id: 'CBSE Class 10', title: 'CBSE Class 10', subtitle: 'Board Exam Target • Math, Science, English, SST', icon: '🎯', badge: 'Popular' },
  { id: 'CBSE Class 9', title: 'CBSE Class 9', subtitle: 'Foundational Mastery • Science & Advanced Math', icon: '🚀', badge: 'Core' },
  { id: 'CBSE Class 8', title: 'CBSE Class 8', subtitle: 'Middle School Excellence • Concept Builder', icon: '💡', badge: 'Foundation' },
];

export default function ClassOnboardingGate({ onComplete, showToast }: ClassOnboardingGateProps) {
  const { profile, updateProfileCustom, selectedClass, setSelectedClass } = useAuth();
  const [selected, setSelected] = useState<string>(profile?.class || selectedClass || 'CBSE Class 10');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await setSelectedClass(selected);
      await updateProfileCustom({
        class: selected,
        isOnboarded: true
      });
      showToast('🎉 Welcome to ' + selected + '!');
      onComplete();
    } catch (err: any) {
      showToast('❌ Failed to save class: ' + (err?.message || err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col items-center justify-center p-4 sm:p-6 relative selection:bg-orange/20 selection:text-orange">
      <div className="absolute inset-0 bg-gradient-to-tr from-orange/5 via-transparent to-amber-500/5 pointer-events-none" />

      <div className="max-w-[560px] w-full bg-surface border border-border rounded-[40px] p-6 sm:p-10 shadow-2xl space-y-8 animate-scaleIn relative mx-auto my-auto">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-orange-lt border-2 border-orange/30 flex items-center justify-center text-orange mx-auto shadow-lg shadow-orange/15">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-lt text-orange border border-orange-mid/30 text-[10px] font-black uppercase tracking-wider">
            <Sparkles className="w-3 h-3" />
            <span>Step 2: Student Onboarding</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-black text-ink tracking-tight">
            Select Your CBSE Class & Syllabus
          </h1>
          <p className="text-xs sm:text-sm text-ink2 max-w-md mx-auto leading-relaxed">
            Choose your current academic level so Padhlo can tailor board test series, chapter study plans, and daily practice papers just for you.
          </p>
        </div>

        {/* Class Selection Cards */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            {CLASSES.map((cls) => {
              const isSelected = selected === cls.id;
              return (
                <button
                  type="button"
                  key={cls.id}
                  onClick={() => setSelected(cls.id)}
                  className={cn(
                    "w-full text-left p-4 sm:p-5 rounded-3xl border-2 transition-all flex items-center justify-between gap-4 cursor-pointer",
                    isSelected 
                      ? "bg-orange-lt/40 border-orange shadow-md shadow-orange/10 scale-[1.01]" 
                      : "bg-surface2 hover:bg-surface3 border-border hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 transition-colors",
                      isSelected ? "bg-orange text-white shadow-md shadow-orange/20" : "bg-surface border border-border"
                    )}>
                      {cls.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-black text-sm sm:text-base text-ink">
                          {cls.title}
                        </h3>
                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-orange/10 text-orange border border-orange/20">
                          {cls.badge}
                        </span>
                      </div>
                      <p className="text-xs text-ink3 font-medium mt-0.5">
                        {cls.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className={cn(
                    "w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                    isSelected ? "bg-orange border-orange text-white" : "border-border"
                  )}>
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 mt-4 bg-orange hover:bg-orange/95 active:scale-[0.98] text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-orange/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{loading ? 'Setting up your desk...' : 'Enter Padhlo Classroom →'}</span>
          </button>
        </form>

        <div className="text-center">
          <p className="text-[10px] text-ink3 font-medium">
            You can change your class anytime from your student profile settings.
          </p>
        </div>

      </div>
    </div>
  );
}
