/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Zap, 
  Crown, 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Unlock, 
  Lock, 
  BookOpen, 
  Sparkles,
  Award,
  Download,
  FileText,
  CreditCard
} from 'lucide-react';
import { useAuth, getUserTier } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { ResourceTier, BillingCycle, PaymentTransaction } from '../types';
import { cn } from '../lib/utils';
import PaymentModal from './PaymentModal';
import { getUserPaymentHistory, printTaxInvoice, cancelSubscription } from '../services/paymentService';

export default function Subscription({ navigateTo, showToast }: { navigateTo: (s: any) => void; showToast: (msg: string) => void }) {
  const { user, profile, updateProfileCustom, setAuthModalOpen } = useAuth();
  const { settings } = useSettings();
  const [selectedBilling, setSelectedBilling] = useState<BillingCycle>('monthly');
  const [isUpgrading, setIsUpgrading] = useState(false);

  // Payment Modal state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [targetPaymentTier, setTargetPaymentTier] = useState<ResourceTier>('pro');
  const [userInvoices, setUserInvoices] = useState<PaymentTransaction[]>([]);
  const [isLoadingInvoices, setIsLoadingInvoices] = useState(false);

  const userTier = getUserTier(profile);
  const currentPlan = profile?.role === 'owner' ? 'owner access' : (profile?.plan || 'free');

  const billingOptions: { id: BillingCycle, label: string, badge?: string }[] = [
    { id: 'monthly', label: 'Monthly' },
    { id: 'quarterly', label: 'Quarterly', badge: 'Save 20%' },
    { id: 'annual', label: 'Annual', badge: 'Save 40%' }
  ];

  useEffect(() => {
    if (user?.uid) {
      loadInvoices();
    }
  }, [user?.uid]);

  const loadInvoices = async () => {
    if (!user?.uid) return;
    setIsLoadingInvoices(true);
    try {
      const history = await getUserPaymentHistory(user.uid);
      setUserInvoices(history);
    } catch (_) {}
    finally {
      setIsLoadingInvoices(false);
    }
  };

  const [confirmCancel, setConfirmCancel] = useState(false);

  const handleCancelPlan = async () => {
    setIsUpgrading(true);
    try {
      await cancelSubscription();
      await updateProfileCustom({
        plan: 'free',
        billingCycle: undefined,
        planExpiresAt: undefined,
      });
      setConfirmCancel(false);
      showToast('Active subscription cancelled. Switched to Free Scholar tier.');
    } catch (e: any) {
      showToast(e.message || 'Failed to cancel subscription');
    } finally {
      setIsUpgrading(false);
    }
  };

  const handlePlanSelect = async (targetTier: ResourceTier) => {
    if (!user || !profile) {
      setAuthModalOpen(true);
      return;
    }

    if (targetTier === 'free') {
      await handleCancelPlan();
      return;
    }

    // Pro or Infinity requires payment gateway checkout
    setTargetPaymentTier(targetTier);
    setIsPaymentOpen(true);
  };

  return (
    <div className="max-w-[940px] mx-auto px-4 py-8 pb-32 space-y-8 animate-fadeIn text-left">
      <div className="flex items-center gap-3">
        <button 
          onClick={() => navigateTo('home')}
          className="w-10 h-10 bg-surface rounded-full flex items-center justify-center border border-border shadow-xs text-ink2 hover:text-ink hover:bg-surface2 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-display font-black text-ink">Subscription Plans & Passes</h1>
          <p className="text-xs text-ink3 font-medium mt-0.5">
            Choose your academic learning pass. All plans include full NCERT syllabus tracking.
          </p>
        </div>
      </div>

      <div className="bg-surface rounded-[40px] border border-border shadow-xl p-6 sm:p-8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 z-10 relative">
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-[0.15em] text-ink3">Current Academic Enrollment</span>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl font-bold font-display capitalize text-orange">
                {profile?.batchTier ? `${profile.batchTier.toUpperCase()} TIER` : currentPlan}
              </span>
              <ShieldCheck className="w-5 h-5 text-orange" />
              {profile?.batchName && (
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-orange-lt text-orange border border-orange/20">
                  {profile.batchName}
                </span>
              )}
            </div>
            {profile?.planExpiresAt && (
              <span className="text-[11px] text-ink3 block">
                Valid until {new Date(profile.planExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} • One-time pass (no auto-renewal)
              </span>
            )}
            {(userTier === 'pro' || userTier === 'infinity') && profile?.role !== 'owner' && (
              <div className="pt-2">
                {confirmCancel ? (
                  <div className="inline-flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-1.5 text-xs">
                    <span className="text-rose-600 font-bold">Cancel paid pass now?</span>
                    <button
                      type="button"
                      disabled={isUpgrading}
                      onClick={handleCancelPlan}
                      className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold text-[10px] uppercase cursor-pointer"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="px-2 py-1 bg-surface border border-border rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Cancel Active Plan
                  </button>
                )}
              </div>
            )}
          </div>
          
          <div className="bg-surface2 p-1 rounded-2xl flex max-w-[280px]">
            {billingOptions.map(option => (
              <button
                key={option.id}
                onClick={() => setSelectedBilling(option.id)}
                className={`flex-1 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all relative cursor-pointer ${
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

        {/* 3-Tier Comparison Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5 relative z-10">
          
          {/* 1. FREE PLAN */}
          <div className={cn(
            "p-6 rounded-[28px] border flex flex-col justify-between transition-all",
            userTier === 'free' 
              ? "border-emerald-500/50 bg-emerald-500/5 shadow-xs" 
              : "border-border bg-surface2/40"
          )}>
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 block">Standard Tier</span>
                <h3 className="text-xl font-bold font-display text-ink">Free Scholar</h3>
                <div className="text-2xl font-black text-ink font-display mt-2">
                  ₹0 <span className="text-xs font-normal text-ink3">/ lifetime</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border">
                <ul className="space-y-2.5 text-xs text-ink2">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>Free Curriculum Resources & Chapter Syllabus</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>Basic Adaptive Path Planner</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>Standard Chapter Practice MCQs</span>
                  </li>
                  <li className="flex items-start gap-2 text-ink3/40 line-through">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Pro Curated Resources & Formulas</span>
                  </li>
                  <li className="flex items-start gap-2 text-ink3/40 line-through">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Infinity VIP 2026 Predicted Leaks</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => handlePlanSelect('free')}
              disabled={userTier === 'free' || isUpgrading}
              className="mt-6 w-full py-3 bg-surface2 hover:bg-surface3 text-ink rounded-xl text-[10px] font-black uppercase tracking-wider transition-all text-center border border-border cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {userTier === 'free' ? 'Current Plan' : 'Select Free'}
            </button>
          </div>

          {/* 2. PRO PLAN */}
          <div className={cn(
            "p-6 rounded-[28px] border flex flex-col justify-between transition-all relative",
            userTier === 'pro' 
              ? "border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/10" 
              : "border-blue-500/30 bg-blue-500/5 hover:border-blue-500/60"
          )}>
            <div className="absolute -top-3 left-6 bg-blue-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
              Popular Choice
            </div>

            <div className="space-y-4 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">Curated Materials</span>
                <h3 className="text-xl font-bold font-display text-blue-700 dark:text-blue-400">Pro Pass</h3>
                <div className="text-2xl font-black text-blue-700 dark:text-blue-400 font-display mt-2">
                  {selectedBilling === 'monthly' ? `₹${settings.subscriptionMonthlyPrice || 299}` : selectedBilling === 'quarterly' ? `₹${settings.subscriptionQuarterlyPrice || 699}` : `₹${settings.subscriptionAnnualPrice || 1999}`}
                  <span className="text-xs font-normal text-ink3"> /{selectedBilling}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border">
                <ul className="space-y-2.5 text-xs text-ink2">
                  <li className="flex items-start gap-2 font-medium">
                    <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Access All <strong>Pro Tier Resources</strong></span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Top 50 Most Repeated Board Equations</span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>NCERT Exemplar Theorem Proof Dossiers</span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>Unlimited VidyaGuru AI Doubt Clearing</span>
                  </li>
                  <li className="flex items-start gap-2 text-ink3/40 line-through">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Infinity VIP 2026 Predicted Leaks</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => handlePlanSelect('pro')}
              disabled={userTier === 'pro' || isUpgrading}
              className="mt-6 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all text-center shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{userTier === 'pro' ? 'Current Active Plan' : 'Pay & Upgrade to Pro'}</span>
            </button>
          </div>

          {/* 3. INFINITY VIP PLAN */}
          <div className={cn(
            "p-6 rounded-[28px] border flex flex-col justify-between transition-all relative overflow-hidden",
            userTier === 'infinity' 
              ? "border-purple-500 bg-purple-500/10 shadow-lg shadow-purple-500/10" 
              : "border-purple-500/40 bg-gradient-to-br from-purple-500/10 via-pink-500/5 to-surface hover:border-purple-500"
          )}>
            <div className="absolute -top-3 left-6 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
              Ultimate VIP
            </div>

            <div className="space-y-4 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 block">Rank Booster</span>
                <h3 className="text-xl font-bold font-display text-purple-700 dark:text-purple-400">Infinity VIP</h3>
                <div className="text-2xl font-black text-purple-700 dark:text-purple-400 font-display mt-2">
                  {selectedBilling === 'monthly' ? `₹${(settings.subscriptionMonthlyPrice || 299) + 200}` : selectedBilling === 'quarterly' ? `₹${(settings.subscriptionQuarterlyPrice || 699) + 400}` : `₹${(settings.subscriptionAnnualPrice || 1999) + 1000}`}
                  <span className="text-xs font-normal text-ink3"> /{selectedBilling}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-border">
                <ul className="space-y-2.5 text-xs text-ink2">
                  <li className="flex items-start gap-2 font-bold text-purple-800 dark:text-purple-300">
                    <Crown className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Everything in Free & Pro Included</span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Crown className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Exclusive <strong>Infinity VIP Resources</strong></span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Crown className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>CBSE 2026 Predicted Board Paper Question Bank</span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Crown className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>AIR 1 Topper Handwritten Copies & Marking Schemes</span>
                  </li>
                  <li className="flex items-start gap-2 font-medium">
                    <Crown className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>HOTS Olympiad & Masterclass Video Breakdown</span>
                  </li>
                </ul>
              </div>
            </div>

            <button
              onClick={() => handlePlanSelect('infinity')}
              disabled={userTier === 'infinity' || isUpgrading}
              className="mt-6 w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all text-center shadow-md shadow-purple-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{userTier === 'infinity' ? 'Current Active VIP' : 'Pay & Activate Infinity VIP'}</span>
            </button>
          </div>

        </div>
      </div>

      {/* Tax Invoices & Receipt Ledger */}
      {userInvoices.length > 0 && (
        <div className="bg-surface rounded-[32px] border border-border p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-orange" />
              <h3 className="text-base font-bold text-ink">Payment Invoices & Receipts</h3>
            </div>
            <span className="text-xs text-ink3">{userInvoices.length} transactions</span>
          </div>

          <div className="divide-y divide-border">
            {userInvoices.map((inv) => (
              <div key={inv.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink font-mono">{inv.invoiceNumber}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-emerald-500/10 text-emerald-600 rounded-full">
                      {inv.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink3 mt-0.5">
                    {inv.plan.toUpperCase()} Plan • {inv.billingCycle} • {new Date(inv.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-ink">₹{inv.amount}</span>
                  <button
                    onClick={() => printTaxInvoice(inv)}
                    className="p-2 bg-surface2 hover:bg-surface3 text-ink2 hover:text-ink rounded-xl border border-border cursor-pointer transition-all flex items-center gap-1.5 text-xs font-semibold"
                    title="Download Tax Invoice"
                  >
                    <Download className="w-4 h-4 text-orange" />
                    <span className="hidden sm:inline">Receipt</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Gateway Drawer / Modal */}
      <PaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        targetPlan={targetPaymentTier}
        billingCycle={selectedBilling}
        showToast={showToast}
        onPaymentSuccess={() => {
          loadInvoices();
        }}
      />
    </div>
  );
}
