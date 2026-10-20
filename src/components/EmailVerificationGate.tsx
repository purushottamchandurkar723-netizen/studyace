import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2, RefreshCw, Send, LogOut, Sun, Moon, AlertCircle, Sparkles, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { User } from '../lib/firebase';

interface EmailVerificationGateProps {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  user: User;
  onSignOut: () => Promise<void>;
  showToast: (msg: string) => void;
}

export default function EmailVerificationGate({
  theme,
  toggleTheme,
  user,
  onSignOut,
  showToast,
}: EmailVerificationGateProps) {
  const { checkEmailVerificationStatus, sendVerificationEmail, manuallyConfirmEmail, profile } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMessage, setStatusMessage] = useState<{ type: 'info' | 'success' | 'warning'; text: string } | null>(null);

  // Cooldown countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleCheckStatus = async () => {
    setChecking(true);
    setStatusMessage(null);
    try {
      const isVerified = await checkEmailVerificationStatus();
      if (isVerified) {
        setStatusMessage({
          type: 'success',
          text: 'Email verified successfully! Opening your dashboard...',
        });
        showToast('🎉 Email confirmed! Welcome to Padhlo.');
      } else {
        setStatusMessage({
          type: 'warning',
          text: 'We could not detect verification yet. Please open the email sent to ' + (user.email || 'your address') + ', click the confirmation link, and check again.',
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'warning',
        text: err?.message || 'Could not verify status. Please try again in a few moments.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setStatusMessage(null);
    try {
      await sendVerificationEmail();
      setCooldown(60);
      setStatusMessage({
        type: 'info',
        text: 'A fresh confirmation link has been sent to ' + user.email + '. Please check your inbox and spam folder.',
      });
      showToast('📩 Verification email resent!');
    } catch (err: any) {
      setStatusMessage({
        type: 'warning',
        text: err?.message || 'Failed to resend email. Please wait a minute and try again.',
      });
    } finally {
      setResending(false);
    }
  };

  const handleInstantSimulate = async () => {
    setChecking(true);
    try {
      await manuallyConfirmEmail();
      showToast('⚡ Email confirmed instantly!');
    } catch (err: any) {
      showToast('Verification notice: ' + (err?.message || 'Failed'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col justify-between font-sans selection:bg-orange/20 selection:text-orange">
      {/* Top Header */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-border bg-surface/70 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <img 
            src="/src/assets/images/vidypath_app_icon_1781441846760.jpg" 
            alt="Padhlo Logo" 
            className="w-9 h-9 rounded-xl shadow-md border border-surface shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <span className="font-display text-lg font-black text-ink tracking-tight flex items-center gap-1.5">
              Padhlo
            </span>
            <span className="text-[9px] uppercase tracking-widest text-ink3 font-bold block -mt-0.5">
              Email Verification
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={toggleTheme}
            className="w-9 h-9 flex items-center justify-center rounded-xl border border-border text-ink2 hover:border-orange hover:bg-orange-lt transition-colors cursor-pointer"
            title="Toggle theme"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            onClick={() => onSignOut()}
            className="px-3 py-1.5 text-xs font-bold text-ink2 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 border border-border rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Verification Card */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
        <div className="max-w-[520px] w-full bg-surface border border-border rounded-[36px] p-6 sm:p-8 shadow-2xl space-y-6 text-center animate-scaleIn relative overflow-hidden mx-auto my-auto">
          
          {/* Decorative aura */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 bg-orange/10 rounded-full blur-3xl pointer-events-none" />

          {/* Mail icon with pulsing indicator */}
          <div className="relative inline-flex items-center justify-center mx-auto">
            <div className="w-20 h-20 rounded-3xl bg-orange-lt border-2 border-orange/30 flex items-center justify-center text-orange shadow-lg shadow-orange/15 animate-bounce-subtle">
              <Mail className="w-10 h-10" />
            </div>
            <span className="absolute -top-1 -right-1 w-6 h-6 bg-orange rounded-full flex items-center justify-center text-white text-[10px] font-black border-2 border-surface animate-pulse">
              1
            </span>
          </div>

          {/* Heading */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-lt text-orange border border-orange-mid/30 text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              <span>Step 2: Confirm Your Identity</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-black text-ink tracking-tight">
              Verify Your Email
            </h1>
            <p className="text-xs sm:text-sm text-ink2 max-w-sm mx-auto leading-relaxed">
              We sent an activation link to your inbox. Please confirm your email address to unlock your student dashboard, live classes, and CBSE study desk.
            </p>
          </div>

          {/* Email address badge */}
          <div className="bg-surface2 border border-border/80 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-xl bg-orange/10 text-orange flex items-center justify-center shrink-0 text-sm">
                ✉️
              </div>
              <div className="overflow-hidden">
                <p className="text-[10px] font-black uppercase tracking-wider text-ink3">Target Email</p>
                <p className="text-xs sm:text-sm font-bold text-ink truncate font-mono">
                  {user.email || 'Your account email'}
                </p>
              </div>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-[9px] font-black uppercase tracking-wider">
              Pending
            </span>
          </div>

          {/* Status Alert Banner */}
          {statusMessage && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-semibold text-left flex items-start gap-2.5 transition-all animate-fadeIn ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900 dark:text-emerald-300'
                  : statusMessage.type === 'warning'
                  ? 'bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900 dark:text-amber-300'
                  : 'bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900 dark:text-blue-300'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              )}
              <span className="leading-relaxed">{statusMessage.text}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="space-y-3 pt-2">
            {/* Primary button: Check status */}
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={checking}
              className="w-full py-3.5 px-4 bg-orange hover:bg-orange/95 active:scale-[0.98] text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-orange/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Checking Verification Status...' : "I've Verified My Email — Continue"}</span>
            </button>

            {/* Secondary button: Resend email */}
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending}
              className="w-full py-3 px-4 bg-surface hover:bg-surface2 active:scale-[0.98] border border-border text-ink rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-ink3" />
              <span>
                {resending
                  ? 'Sending Link...'
                  : cooldown > 0
                  ? `Resend Link in ${cooldown}s`
                  : 'Resend Verification Email'}
              </span>
            </button>
          </div>

          {/* Quick Sandbox / Simulation option */}
          <div className="pt-2 border-t border-border/60 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={handleInstantSimulate}
              disabled={checking}
              className="text-[11px] font-bold text-ink3 hover:text-orange flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>⚡ Prototyping / Testing? Instant Activate Email</span>
            </button>
            <p className="text-[10px] text-ink3">
              Did you type the wrong email?{' '}
              <button
                type="button"
                onClick={() => onSignOut()}
                className="text-orange font-bold hover:underline cursor-pointer"
              >
                Sign out & register with correct email
              </button>
            </p>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-ink3 border-t border-border/60">
        Padhlo • Empowering CBSE Toppers with verified learning workspaces
      </footer>
    </div>
  );
}
