import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { X, LogIn, Mail, Lock, User, BookOpen, GraduationCap, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';

const AVATARS = [
  { id: 'fox', emoji: '🦊', label: 'Clever Fox', bg: 'bg-amber-100 border-amber-200 text-amber-700' },
  { id: 'owl', emoji: '🦉', label: 'Wise Owl', bg: 'bg-green-100 border-green-200 text-green-700' },
  { id: 'rocket', emoji: '🚀', label: 'Star Scholar', bg: 'bg-orange-100 border-orange-200 text-orange-700' },
  { id: 'bulb', emoji: '💡', label: 'Tech Brain', bg: 'bg-yellow-100 border-yellow-200 text-yellow-700' },
  { id: 'lion', emoji: '🦁', label: 'Bold Topper', bg: 'bg-red-100 border-red-200 text-red-700' },
  { id: 'grad', emoji: '🎓', label: 'CBSE Champ', bg: 'bg-blue-100 border-blue-200 text-blue-700' },
];

interface AuthModalProps {
  onClose: () => void;
  isMandatory?: boolean;
}

export default function AuthModal({ onClose, isMandatory }: AuthModalProps) {
  const { signInWithEmail, signUpWithEmail } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [classVal, setClassVal] = useState('CBSE Class 10');
  const [schoolVal, setSchoolVal] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('fox');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [botTrap, setBotTrap] = useState('');
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  const getAvatarEmoji = (id: string) => {
    return AVATARS.find(a => a.id === id)?.emoji || '🦊';
  };

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[AuthModal Trace] Mounted. isMandatory:', isMandatory, 'isSignUp:', isSignUp);
    }
  }, [isMandatory, isSignUp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (botTrap.trim()) {
      setError('Unable to process submission.');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      if (isSignUp) {
        if (!name.trim()) throw new Error('Please enter your full name');
        if (!email.trim()) throw new Error('Please enter your email address');
        if (password.length < 6) throw new Error('Password must be at least 6 characters');

        const avatarEmoji = getAvatarEmoji(selectedAvatar);
        await signUpWithEmail(
          email.trim(),
          password,
          name.trim(),
          classVal || 'CBSE Class 10',
          schoolVal.trim() || undefined,
          avatarEmoji
        );
      } else {
        if (!email.trim()) throw new Error('Please enter your email address');
        if (!password) throw new Error('Please enter your password');

        await signInWithEmail(email.trim(), password);
      }
      onClose();
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error(err);
      }
      let errMsg = err?.message || 'An authentication error occurred';
      if (err?.code === 'auth/user-not-found' || err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
        errMsg = 'Invalid email or password. Please double check and try again.';
      } else if (err?.code === 'auth/email-already-in-use') {
        errMsg = 'This email address already exists! Click "Sign In" above to log in with your password.';
      } else if (err?.code === 'auth/invalid-email') {
        errMsg = 'Please enter a valid email address.';
      } else if (err?.code === 'auth/weak-password') {
        errMsg = 'Password is too weak. Please use at least 6 characters.';
      } else if (err?.code === 'auth/unauthorized-domain') {
        errMsg = 'Authentication domain configuration issue. Please use the Email & Password form to sign in.';
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className={cn(
        "z-100 flex justify-center items-center p-4 animate-fadeIn",
        isMandatory ? "min-h-[100dvh] w-full bg-bg text-ink" : "fixed inset-0 bg-black/60 backdrop-blur-sm"
      )}
      onClick={() => { if (!isMandatory) onClose(); }}
    >
      <div 
        className="bg-surface rounded-[36px] border border-border p-6 shadow-2xl relative overflow-y-auto text-center space-y-6 animate-scaleIn"
        style={{ height: '601px', width: '481px', maxWidth: '100%' }}
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Close Button */}
        {!isMandatory && (
          <button 
            onClick={onClose}
            type="button"
            className="absolute top-4 right-4 p-2 bg-surface2 hover:bg-surface3 border border-border text-ink3 hover:text-ink rounded-full transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Branding header */}
        <div className="flex flex-col items-center pt-2 gap-2 text-center">
          <img 
            src="/src/assets/images/vidypath_app_icon_1781441846760.jpg" 
            alt="Padhlo Logo" 
            className="w-14 h-14 rounded-2xl shadow-xl border-2 border-surface shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <h3 className="text-xl font-display tracking-tight text-ink">
              Padhlo
            </h3>
            <p className="text-[10px] text-ink2 uppercase font-black tracking-widest mt-0.5">
              Learn • Practice • Master
            </p>
          </div>
        </div>

        {/* Tab Switcher: Sign Up vs Sign In */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface2 rounded-2xl border border-border">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsSignUp(false);
            }}
            className={cn(
              "py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer",
              !isSignUp 
                ? "bg-surface text-ink shadow-sm font-black border border-border/50" 
                : "text-ink3 hover:text-ink"
            )}
          >
            🔑 Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsSignUp(true);
            }}
            className={cn(
              "py-2 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer",
              isSignUp 
                ? "bg-orange text-white shadow-sm font-black" 
                : "text-ink3 hover:text-ink"
            )}
          >
            📝 Create Account
          </button>
        </div>

        {/* Error pill */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-2xl text-xs font-semibold text-left flex flex-col gap-2 animate-shake">
            <div className="flex gap-2">
              <span className="shrink-0 text-base">⚠️</span>
              <span className="leading-relaxed">{error}</span>
            </div>
            {error.includes('already exists') && isSignUp && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setIsSignUp(false);
                }}
                className="self-start text-[11px] font-black text-orange underline hover:text-orange/80 cursor-pointer"
              >
                Switch to Sign In →
              </button>
            )}
          </div>
        )}



        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {isSignUp && (
            <>
              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
                  <input
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-surface2 border border-border rounded-2xl text-sm focus:border-orange focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Class & School Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2">Class / Syllabus</label>
                  <div className="relative">
                    <BookOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
                    <select
                      value={classVal}
                      onChange={(e) => setClassVal(e.target.value)}
                      required
                      className="w-full pl-10 pr-4 py-3 bg-surface2 border border-border rounded-2xl text-sm focus:border-orange focus:outline-none transition-colors appearance-none"
                    >
                      <option value="" disabled>Select Class *</option>
                      <option value="CBSE Class 10">CBSE Class 10</option>
                      <option value="CBSE Class 9">CBSE Class 9</option>
                      <option value="CBSE Class 8">CBSE Class 8</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2">School <span className="opacity-55">(Optional)</span></label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
                    <input
                      type="text"
                      placeholder="e.g. KV School"
                      value={schoolVal}
                      onChange={(e) => setSchoolVal(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-surface2 border border-border rounded-2xl text-sm focus:border-orange focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Scholar Avatar Selection */}
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Choose Student Avatar
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {AVATARS.map((avatar) => (
                    <button
                      type="button"
                      key={avatar.id}
                      onClick={() => setSelectedAvatar(avatar.id)}
                      className={cn(
                        "p-2.5 rounded-2xl border flex flex-col items-center justify-center transition-all bg-surface hover:scale-105 active:scale-95 cursor-pointer",
                        selectedAvatar === avatar.id 
                          ? "border-orange ring-2 ring-orange/10 scale-105 shadow-sm" 
                          : "border-border/60 hover:border-slate-300"
                      )}
                    >
                      <span className="text-2xl">{avatar.emoji}</span>
                      <span className="text-[8px] font-black uppercase tracking-tighter mt-1 text-ink2 line-clamp-1">{avatar.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
              <input
                type="email"
                required
                placeholder="you@school.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-surface2 border border-border rounded-2xl text-sm focus:border-orange focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-ink3 ml-2 flex justify-between">
              <span>Password</span>
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink3" />
              <input
                type="password"
                required
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-surface2 border border-border rounded-2xl text-sm focus:border-orange focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Invisible honeypot bot field */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="website_hp">Website</label>
            <input
              id="website_hp"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={botTrap}
              onChange={(e) => setBotTrap(e.target.value)}
            />
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 bg-orange hover:bg-orange/95 text-white text-xs font-black uppercase tracking-widest rounded-2xl transition-all shadow-lg hover:shadow-orange/15 shadow-orange/10 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Processing...' : isSignUp ? 'Register & Enter Classroom' : 'Sign In'}
          </button>

          <p className="text-[10px] text-ink3 text-center leading-relaxed pt-1">
            By continuing, you agree to our{' '}
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="text-orange underline font-bold cursor-pointer"
            >
              Terms of Use
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="text-orange underline font-bold cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
        </form>

        {/* Footer toggling */}
        <div className="text-center pt-2">
          <p className="text-xs text-ink3 font-medium">
            {isSignUp ? 'Already registered?' : "First time using Padhlo?"}{' '}
            <button
              onClick={() => {
                setError(null);
                setIsSignUp(!isSignUp);
              }}
              type="button"
              className="text-orange hover:underline font-black outline-none bg-none border-none p-0"
            >
              {isSignUp ? 'Sign In' : 'Create Student Account'}
            </button>
          </p>
        </div>
      </div>

      {legalDoc && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLegalDoc(null);
          }}
        >
          <div
            className="bg-surface border border-border rounded-3xl max-w-md w-full p-6 space-y-4 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="text-sm font-black uppercase tracking-wider text-ink">
                {legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
              </h4>
              <button
                type="button"
                onClick={() => setLegalDoc(null)}
                className="p-1.5 rounded-full bg-surface2 hover:bg-surface3 text-ink3 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {legalDoc === 'privacy' ? (
              <div className="text-xs text-ink2 space-y-2.5 leading-relaxed max-h-64 overflow-y-auto">
                <p>Padhlo collects your name, email, class level, study progress, and quiz results to personalize your CBSE learning workspace.</p>
                <p>Data processors: Google Firebase (authentication & cloud sync), Google Gemini / Groq (AI doubt solving & grading — no training on student PII), and Razorpay (payment checkout).</p>
                <p>Account data is retained while your account is active. You can permanently delete your account and erase all records at any time from your Profile screen.</p>
              </div>
            ) : (
              <div className="text-xs text-ink2 space-y-2.5 leading-relaxed max-h-64 overflow-y-auto">
                <p>Padhlo accounts are for individual CBSE study and practice. Do not attempt automated scraping, abuse AI endpoints, or share paid materials.</p>
                <p>Paid Pro and Infinity passes are fixed-period passes (Monthly / Quarterly / Annual) without automatic recurring charges and can be cancelled anytime in Subscription Settings.</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setLegalDoc(null)}
              className="w-full py-2.5 bg-orange text-white text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
