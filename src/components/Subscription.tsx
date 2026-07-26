import React, { useState } from 'react';
import { ShieldCheck, Zap, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';

export default function Subscription({ navigateTo, showToast }: { navigateTo: (s: any) => void; showToast: (msg: string) => void }) {
  const { profile, updateProfileCustom, setAuthModalOpen } = useAuth();
  const { settings } = useSettings();
  const [selectedBilling, setSelectedBilling] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [isUpgrading, setIsUpgrading] = useState(false);

  const currentPlan = profile?.role === 'owner' ? 'owner access' : (profile?.plan || 'free');
  const isPremium = profile?.plan === 'premium' || profile?.role === 'owner';

  const billingOptions: { id: 'monthly' | 'quarterly' | 'annual', label: string, badge?: string }[] = [
    { id: 'monthly', label: 'Monthly' },
    { id: 'quarterly', label: 'Quarterly', badge: 'Save 20%' },
    { id: 'annual', label: 'Annual', badge: 'Save 40%' }
  ];

  const handleUpgrade = async () => {
    if (!profile) {
      setAuthModalOpen(true);
      return;
    }
    
    setIsUpgrading(true);
    try {
      await updateProfileCustom({ plan: 'premium' });
      showToast('🎉 Successfully upgraded to Premium!');
      setTimeout(() => navigateTo('home'), 1500);
    } catch (e: any) {
      showToast(e.message || 'Failed to upgrade. Please try again.');
    } finally {
      setIsUpgrading(false);
    }
  };

  return (
    <div className="max-w-[780px] mx-auto px-4 py-8 pb-32 space-y-8 animate-fadeIn">
      <div className="flex items-center gap-3">
        <button 
          onClick={() => navigateTo('home')}
          className="w-10 h-10 bg-surface rounded-full flex items-center justify-center border border-border shadow-sm text-ink2 hover:text-ink hover:bg-surface2 transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-display font-black text-ink">Upgrade to Premium</h1>
          <p className="text-xs text-ink3 font-medium mt-1">Unlock VidyaGuru, smart mock tests and infinite practice capability.</p>
        </div>
      </div>

      <div className="bg-surface rounded-[40px] border border-border shadow-xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl -ml-24 -mt-24 pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 z-10 relative">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-[0.15em] text-ink3">Current Plan</span>
            <div className="flex items-center gap-2">
              <span className={`text-xl font-bold font-display capitalize ${isPremium ? 'text-emerald-500' : 'text-slate-500'}`}>
                {currentPlan}
              </span>
              {isPremium && (
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
              )}
            </div>
          </div>
          
          <div className="bg-surface2 p-1 rounded-2xl flex max-w-[280px]">
            {billingOptions.map(option => (
              <button
                key={option.id}
                onClick={() => setSelectedBilling(option.id)}
                className={`flex-1 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all relative ${
                  selectedBilling === option.id 
                    ? 'bg-surface shadow-md shadow-black/5 text-ink' 
                    : 'text-ink3 hover:text-ink2'
                }`}
              >
                {option.label}
                {option.badge && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-orange text-white text-[8px] px-1.5 py-0.5 rounded-full whitespace-nowrap">
                    {option.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
          <div className="p-6 rounded-[28px] border border-border bg-surface2/50 opacity-80 cursor-not-allowed">
            <h3 className="text-xl font-bold font-display text-slate-500">Free Plan</h3>
            <p className="text-xs text-ink3 mt-1">Basic syllabus access</p>
            <div className="mt-4 pt-4 border-t border-border">
              <ul className="space-y-3">
                <li className="flex items-start gap-2 text-sm text-slate-500">
                  <Check className="w-4 h-4 mt-0.5" />
                  <span>Access to chapters</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-500">
                  <Check className="w-4 h-4 mt-0.5" />
                  <span>Basic Path Planner</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-ink3/40 line-through">
                  <Check className="w-4 h-4 mt-0.5" />
                  <span>Smart AI Practice Sessions</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-ink3/40 line-through">
                  <Check className="w-4 h-4 mt-0.5" />
                  <span>Custom Board Exams Mock Tests</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="p-6 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 rounded-[28px] border border-emerald-500/30 relative">
            <div className="absolute -top-3 left-4 bg-emerald-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-md">
              Recommended
            </div>
            
            <h3 className="text-xl font-bold font-display text-emerald-600 mt-2">Premium Pass</h3>
            <div className="flex items-baseline gap-1 mt-1 text-emerald-600">
              <span className="text-3xl font-black">
                {selectedBilling === 'monthly' ? `₹${settings.subscriptionMonthlyPrice}` : selectedBilling === 'quarterly' ? `₹${settings.subscriptionQuarterlyPrice}` : `₹${settings.subscriptionAnnualPrice}`}
              </span>
              <span className="text-xs">/{selectedBilling}</span>
            </div>

            <div className="mt-4 pt-4 border-t border-emerald-500/20">
              <ul className="space-y-3">
                <li className="flex items-center gap-2 text-sm text-ink2 font-medium">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  <span>Unlimited VidyaGuru Assistance</span>
                </li>
                <li className="flex items-center gap-2 text-sm text-ink2 font-medium">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  <span>Smart AI Practice Sessions</span>
                </li>
                <li className="flex items-center gap-2 text-sm text-ink2 font-medium">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  <span>Custom Mock Tests & Papers</span>
                </li>
                <li className="flex items-center gap-2 text-sm text-ink2 font-medium">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  <span>Interactive Explanations</span>
                </li>
              </ul>
            </div>

            <button 
              onClick={handleUpgrade}
              disabled={isPremium}
              className="mt-8 w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all text-center hover:scale-[1.01] active:scale-[0.98] cursor-pointer shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPremium ? 'Currently Active' : 'Upgrade to Premium'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
