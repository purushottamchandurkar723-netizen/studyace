/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  X, 
  ShieldCheck, 
  Zap, 
  Crown, 
  CreditCard, 
  QrCode, 
  Building, 
  Check, 
  Copy, 
  Sparkles, 
  ArrowRight, 
  Lock, 
  Download, 
  FileText,
  Clock,
  AlertCircle
} from 'lucide-react';
import { ResourceTier, BillingCycle, PaymentOrder, PaymentTransaction } from '../types';
import { createPaymentOrder, verifyAndFinalizePayment, printTaxInvoice } from '../services/paymentService';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetPlan: ResourceTier;
  billingCycle: BillingCycle;
  showToast: (msg: string) => void;
  onPaymentSuccess?: (transaction: PaymentTransaction) => void;
}

export default function PaymentModal({
  isOpen,
  onClose,
  targetPlan,
  billingCycle,
  showToast,
  onPaymentSuccess
}: PaymentModalProps) {
  const { user, profile, updateProfileCustom } = useAuth();

  const [step, setStep] = useState<'checkout' | 'processing' | 'success'>('checkout');
  const [activeMethod, setActiveMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [isLoadingOrder, setIsLoadingOrder] = useState(false);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [completedTx, setCompletedTx] = useState<PaymentTransaction | null>(null);

  // UPI State
  const [selectedUpiApp, setSelectedUpiApp] = useState<'qr' | 'gpay' | 'phonepe' | 'paytm'>('qr');
  const [customUpiId, setCustomUpiId] = useState('');
  const [qrTimer, setQrTimer] = useState(300); // 5 mins countdown

  // Card State
  const [cardNumber, setCardNumber] = useState('4111 2222 3333 4444');
  const [cardExpiry, setCardExpiry] = useState('08/28');
  const [cardCvv, setCardCvv] = useState('888');
  const [cardName, setCardName] = useState(profile?.name || user?.displayName || 'Student');

  // Netbanking State
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

  // Load Order on open
  useEffect(() => {
    if (!isOpen || !user) return;
    setStep('checkout');
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
    loadOrder();
  }, [isOpen, targetPlan, billingCycle]);

  // QR Timer countdown
  useEffect(() => {
    if (step !== 'checkout' || activeMethod !== 'upi') return;
    const timer = setInterval(() => {
      setQrTimer(prev => (prev > 1 ? prev - 1 : 300));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, activeMethod]);

  const loadOrder = async (couponToApply?: string) => {
    if (!user) return;
    setIsLoadingOrder(true);
    try {
      const newOrder = await createPaymentOrder({
        plan: targetPlan,
        billingCycle,
        couponCode: couponToApply,
        userId: user.uid,
        userEmail: user.email || 'student@vidypath.edu.in',
        userName: profile?.name || user.displayName || 'Student'
      });
      setOrder(newOrder);
      if (couponToApply && (newOrder as any).discountAmount > 0) {
        setAppliedCoupon({
          code: couponToApply.toUpperCase(),
          discount: (newOrder as any).discountAmount
        });
        showToast(`🎉 Coupon ${couponToApply.toUpperCase()} applied! Saved ₹${(newOrder as any).discountAmount}`);
      }
    } catch (err: any) {
      showToast('❌ ' + err.message);
    } finally {
      setIsLoadingOrder(false);
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const clean = couponInput.trim().toUpperCase();
    if (!['TOPPER2026', 'CBSE10', 'BOOST50', 'FREEDOM'].includes(clean)) {
      setCouponError('Invalid coupon code. Try TOPPER2026 or CBSE10');
      return;
    }
    setCouponError('');
    loadOrder(clean);
  };

  const loadRazorpayCheckoutScript = (): Promise<boolean> => {
    if (typeof window === 'undefined') return Promise.resolve(false);
    if ((window as any).Razorpay) return Promise.resolve(true);
    return new Promise((resolve) => {
      const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const finalizeVerifiedPayment = async (
    paymentId: string,
    signature?: string,
    verifiedOrderId?: string
  ) => {
    if (!order || !user) return;
    const transaction = await verifyAndFinalizePayment({
      orderId: verifiedOrderId || order.id,
      paymentId,
      signature,
      orderToken: order.orderToken,
      plan: order.plan,
      billingCycle: order.billingCycle,
      amount: order.amount,
      userId: user.uid,
      userEmail: user.email || 'student@vidypath.edu.in',
      userName: profile?.name || user.displayName || 'Student',
      method: activeMethod,
      couponCode: appliedCoupon?.code,
      discountAmount: appliedCoupon?.discount || 0
    });

    await updateProfileCustom({
      plan: order.plan,
      lastPaymentId: transaction.id,
      billingCycle: order.billingCycle,
      planExpiresAt: (transaction as any).planExpiresAt
    });

    setCompletedTx(transaction);
    setStep('success');
    showToast(`🎉 Welcome to ${order.plan.toUpperCase()}! Your account has been upgraded.`);
    if (onPaymentSuccess) {
      onPaymentSuccess(transaction);
    }
  };

  const handleProcessPayment = async () => {
    if (!order || !user) return;

    setStep('processing');

    try {
      if (!order.isSandbox && order.keyId) {
        const sdkLoaded = await loadRazorpayCheckoutScript();
        if (!sdkLoaded || !(window as any).Razorpay) {
          throw new Error('Unable to load Razorpay Checkout SDK. Check your connection.');
        }

        await new Promise<void>((resolve, reject) => {
          const rzp = new (window as any).Razorpay({
            key: order.keyId,
            amount: order.amountInPaise,
            currency: order.currency || 'INR',
            name: 'Padhlo Education',
            description: `${targetPlan === 'infinity' ? 'Infinity VIP Pass' : 'Pro Scholar Pass'} (${billingCycle})`,
            order_id: order.id,
            prefill: {
              name: profile?.name || user.displayName || 'Student',
              email: user.email || '',
            },
            theme: { color: '#ea580c' },
            handler: async (resp: any) => {
              try {
                await finalizeVerifiedPayment(
                  resp.razorpay_payment_id,
                  resp.razorpay_signature,
                  resp.razorpay_order_id || order.id
                );
                resolve();
              } catch (verifyErr) {
                reject(verifyErr);
              }
            },
            modal: {
              ondismiss: () => {
                setStep('checkout');
                resolve();
              },
            },
          });
          rzp.on('payment.failed', (failResp: any) => {
            reject(new Error(failResp?.error?.description || 'Payment failed in Razorpay Checkout.'));
          });
          rzp.open();
        });
        return;
      }

      // Sandbox checkout flow when Razorpay live keys are not configured
      await new Promise(r => setTimeout(r, 1200));
      const generatedPayId = `pay_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      await finalizeVerifiedPayment(generatedPayId);
    } catch (err: any) {
      setStep('checkout');
      showToast('❌ Payment verification failed: ' + err.message);
    }
  };

  if (!isOpen) return null;

  const planTitle = targetPlan === 'infinity' ? 'Infinity VIP Pass' : 'Pro Scholar Pass';
  const planAccent = targetPlan === 'infinity' ? 'purple' : 'blue';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div 
        className="bg-surface border border-border w-full max-w-[720px] rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-scaleUp"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-border flex items-center justify-between bg-surface2/40">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-11 h-11 rounded-2xl flex items-center justify-center shadow-xs",
              targetPlan === 'infinity' ? "bg-purple-500/20 text-purple-600" : "bg-blue-500/20 text-blue-600"
            )}>
              {targetPlan === 'infinity' ? <Crown className="w-6 h-6" /> : <Zap className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold font-display text-ink">
                  {step === 'success' ? 'Payment Confirmed' : `Subscribe to ${planTitle}`}
                </h2>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                  RBI Compliant
                </span>
              </div>
              <p className="text-xs text-ink3 mt-0.5">
                {step === 'success' ? 'Official tax invoice issued' : `CBSE Class 10 All Subjects • ${billingCycle.toUpperCase()} Access`}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface hover:bg-surface3 border border-border flex items-center justify-center text-ink3 hover:text-ink transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6 text-left">

          {/* STEP 1: CHECKOUT & PAYMENT SELECTION */}
          {step === 'checkout' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Left Column: Payment Options (7 Cols) */}
              <div className="md:col-span-7 space-y-4">
                
                {/* Payment Method Selector Tabs */}
                <div className="grid grid-cols-3 gap-2 p-1 bg-surface2 rounded-2xl border border-border">
                  <button
                    onClick={() => setActiveMethod('upi')}
                    className={cn(
                      "py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                      activeMethod === 'upi' ? "bg-surface shadow-xs text-ink border border-border/80" : "text-ink3 hover:text-ink"
                    )}
                  >
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span>UPI / QR</span>
                  </button>

                  <button
                    onClick={() => setActiveMethod('card')}
                    className={cn(
                      "py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                      activeMethod === 'card' ? "bg-surface shadow-xs text-ink border border-border/80" : "text-ink3 hover:text-ink"
                    )}
                  >
                    <CreditCard className="w-4 h-4 text-blue-600" />
                    <span>Cards</span>
                  </button>

                  <button
                    onClick={() => setActiveMethod('netbanking')}
                    className={cn(
                      "py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                      activeMethod === 'netbanking' ? "bg-surface shadow-xs text-ink border border-border/80" : "text-ink3 hover:text-ink"
                    )}
                  >
                    <Building className="w-4 h-4 text-purple-600" />
                    <span>NetBanking</span>
                  </button>
                </div>

                {/* METHOD 1: UPI */}
                {activeMethod === 'upi' && (
                  <div className="bg-surface2/50 border border-border rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        Instant UPI Payment
                      </span>
                      <span className="text-[11px] font-mono font-medium text-ink3 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Expires in {Math.floor(qrTimer / 60)}:{(qrTimer % 60).toString().padStart(2, '0')}
                      </span>
                    </div>

                    {/* QR Code Card */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col items-center justify-center space-y-3 shadow-xs">
                      <div className="relative p-2 bg-white rounded-xl border border-slate-100">
                        {/* Dynamic SVG UPI QR Code representation */}
                        <svg className="w-36 h-36" viewBox="0 0 100 100" fill="none">
                          <rect width="100" height="100" fill="white"/>
                          {/* Corner Squares */}
                          <rect x="5" y="5" width="28" height="28" rx="4" fill="#0f172a"/>
                          <rect x="9" y="9" width="20" height="20" rx="2" fill="white"/>
                          <rect x="13" y="13" width="12" height="12" rx="1" fill="#0f172a"/>

                          <rect x="67" y="5" width="28" height="28" rx="4" fill="#0f172a"/>
                          <rect x="71" y="9" width="20" height="20" rx="2" fill="white"/>
                          <rect x="75" y="13" width="12" height="12" rx="1" fill="#0f172a"/>

                          <rect x="5" y="67" width="28" height="28" rx="4" fill="#0f172a"/>
                          <rect x="9" y="71" width="20" height="20" rx="2" fill="white"/>
                          <rect x="13" y="75" width="12" height="12" rx="1" fill="#0f172a"/>

                          {/* Data Matrix Dots */}
                          <rect x="40" y="8" width="6" height="6" fill="#0f172a"/>
                          <rect x="52" y="14" width="8" height="6" fill="#0f172a"/>
                          <rect x="42" y="24" width="18" height="6" fill="#0f172a"/>
                          
                          <rect x="10" y="42" width="16" height="6" fill="#0f172a"/>
                          <rect x="32" y="38" width="10" height="12" fill="#0f172a"/>
                          <rect x="48" y="38" width="12" height="10" fill="#0f172a"/>
                          <rect x="68" y="42" width="22" height="6" fill="#0f172a"/>

                          <rect x="40" y="66" width="8" height="18" fill="#0f172a"/>
                          <rect x="54" y="60" width="10" height="10" fill="#0f172a"/>
                          <rect x="70" y="68" width="20" height="8" fill="#0f172a"/>
                          <rect x="68" y="82" width="10" height="10" fill="#0f172a"/>
                          <rect x="84" y="84" width="8" height="8" fill="#0f172a"/>

                          {/* Center Brand Badge */}
                          <circle cx="50" cy="50" r="11" fill="#ea580c"/>
                          <text x="50" y="54" textAnchor="middle" fill="white" fontSize="10" fontWeight="900" fontFamily="sans-serif">V</text>
                        </svg>
                      </div>

                      <div className="text-center">
                        <div className="text-xs font-bold text-slate-800">Scan & Pay via any UPI App</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">UPI ID: vidypath.edu@icici</div>
                      </div>

                      {/* App Badges */}
                      <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                        {['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'CRED'].map(app => (
                          <span key={app} className="text-[9px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {app}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Or Enter UPI ID */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-ink2 uppercase tracking-wider block">
                        Or enter UPI ID / VPA
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="e.g. yourname@okhdfcbank"
                          value={customUpiId}
                          onChange={e => setCustomUpiId(e.target.value)}
                          className="flex-1 bg-surface border border-border rounded-xl px-3 py-2 text-xs text-ink focus:outline-hidden focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={() => setCustomUpiId('topper2026@upi')}
                          className="px-2.5 py-1.5 bg-surface2 hover:bg-surface3 text-[10px] font-bold text-ink2 rounded-xl border border-border cursor-pointer"
                        >
                          Auto-Fill Test
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* METHOD 2: CARDS */}
                {activeMethod === 'card' && (
                  <div className="bg-surface2/50 border border-border rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-ink">Debit / Credit Card</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold bg-blue-500/10 text-blue-600 px-2 py-0.5 rounded-md">RuPay</span>
                        <span className="text-[9px] font-bold bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded-md">Mastercard</span>
                        <span className="text-[9px] font-bold bg-indigo-500/10 text-indigo-600 px-2 py-0.5 rounded-md">Visa</span>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-ink3 uppercase tracking-wider">Card Number</label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={e => setCardNumber(e.target.value)}
                          className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono text-ink mt-1"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-ink3 uppercase tracking-wider">Valid Thru</label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={e => setCardExpiry(e.target.value)}
                            className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono text-ink mt-1"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-ink3 uppercase tracking-wider">CVV</label>
                          <input
                            type="password"
                            maxLength={4}
                            value={cardCvv}
                            onChange={e => setCardCvv(e.target.value)}
                            className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs font-mono text-ink mt-1"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-ink3 uppercase tracking-wider">Cardholder Name</label>
                        <input
                          type="text"
                          value={cardName}
                          onChange={e => setCardName(e.target.value)}
                          className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs text-ink mt-1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* METHOD 3: NETBANKING */}
                {activeMethod === 'netbanking' && (
                  <div className="bg-surface2/50 border border-border rounded-2xl p-4 space-y-3">
                    <span className="text-xs font-bold text-ink block">Select Your Bank</span>
                    <div className="grid grid-cols-2 gap-2">
                      {['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Punjab National Bank', 'Kotak Mahindra'].map(bank => (
                        <button
                          key={bank}
                          type="button"
                          onClick={() => setSelectedBank(bank)}
                          className={cn(
                            "p-2.5 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer",
                            selectedBank === bank ? "bg-surface border-purple-500 text-purple-700 shadow-xs" : "bg-surface border-border text-ink2 hover:border-ink3"
                          )}
                        >
                          {bank}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 text-[11px] text-ink3">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>256-Bit Bank-grade encryption. Instant digital invoice generated upon approval.</span>
                </div>
              </div>

              {/* Right Column: Order Summary (5 Cols) */}
              <div className="md:col-span-5 bg-surface2/40 border border-border rounded-2xl p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink2 border-b border-border pb-2">
                    Order Summary
                  </h3>

                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm font-bold font-display text-ink">{planTitle}</div>
                      <div className="text-[11px] text-ink3 capitalize">{billingCycle} Billing Cycle</div>
                    </div>
                    <span className="text-sm font-black font-display text-ink">
                      ₹{order ? (order as any).baseAmount || order.amount : '...'}
                    </span>
                  </div>

                  {/* Coupon Code Section */}
                  <form onSubmit={handleApplyCoupon} className="space-y-1.5 pt-2">
                    <label className="text-[10px] font-bold text-ink3 uppercase tracking-wider block">Promo Coupon</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="e.g. TOPPER2026"
                        value={couponInput}
                        onChange={e => setCouponInput(e.target.value)}
                        className="flex-1 bg-surface border border-border rounded-xl px-2.5 py-1.5 text-xs uppercase font-mono text-ink focus:outline-hidden"
                      />
                      <button
                        type="submit"
                        disabled={isLoadingOrder}
                        className="px-3 py-1.5 bg-ink text-surface rounded-xl text-xs font-bold hover:opacity-90 transition-all cursor-pointer disabled:opacity-50"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && <p className="text-[10px] text-rose-500 font-medium">{couponError}</p>}
                    {appliedCoupon && (
                      <div className="text-[10px] text-emerald-600 font-bold flex items-center justify-between bg-emerald-500/10 px-2 py-1 rounded-lg">
                        <span>Coupon applied: {appliedCoupon.code}</span>
                        <span>-₹{appliedCoupon.discount}</span>
                      </div>
                    )}
                  </form>

                  {/* Price breakdown */}
                  <div className="border-t border-border pt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between text-ink3">
                      <span>Base Plan Price</span>
                      <span>₹{order ? (order as any).baseAmount || order.amount : 0}</span>
                    </div>

                    {appliedCoupon && (
                      <div className="flex justify-between text-emerald-600 font-medium">
                        <span>Discount Savings</span>
                        <span>-₹{appliedCoupon.discount}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-ink3">
                      <span>GST (18% inclusive)</span>
                      <span>Included</span>
                    </div>

                    <div className="flex justify-between text-sm font-black font-display text-ink pt-2 border-t border-border">
                      <span>Total Amount</span>
                      <span className={cn(
                        "text-base",
                        targetPlan === 'infinity' ? "text-purple-600" : "text-blue-600"
                      )}>
                        ₹{order?.amount ?? '...'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Final Pay CTA + Billing Disclosure */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleProcessPayment}
                    disabled={isLoadingOrder || !order}
                    className={cn(
                      "w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-wider text-white flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
                      targetPlan === 'infinity' 
                        ? "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 shadow-purple-500/25" 
                        : "bg-blue-600 hover:bg-blue-700 shadow-blue-500/25"
                    )}
                  >
                    <Lock className="w-4 h-4" />
                    <span>Authorize & Pay ₹{order?.amount ?? '...'}</span>
                  </button>
                  <p className="text-[10px] text-ink3 leading-relaxed text-center">
                    One-time {billingCycle} pass (no hidden auto-renewal). Cancel anytime from Subscriptions; refunds follow our 7-day support policy.
                  </p>
                </div>
              </div>

            </div>
          )}

          {/* STEP 2: PROCESSING ANIMATION */}
          {step === 'processing' && (
            <div className="py-16 flex flex-col items-center justify-center space-y-4 text-center">
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 rounded-full border-4 border-slate-200 dark:border-slate-800"></div>
                <div className="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <ShieldCheck className="w-8 h-8 text-emerald-600" />
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-ink">Communicating with Payment Gateway</h3>
                <p className="text-xs text-ink3 mt-1 max-w-sm">
                  Verifying cryptographic HMAC signature and provisioning your CBSE Class 10 academic subscription...
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: SUCCESS & INVOICE */}
          {step === 'success' && completedTx && (
            <div className="py-6 space-y-6 text-center">
              <div className="w-16 h-16 bg-emerald-500/20 text-emerald-600 rounded-full flex items-center justify-center mx-auto border-4 border-emerald-500/30">
                <Check className="w-8 h-8" />
              </div>

              <div className="space-y-1">
                <h3 className="text-2xl font-black font-display text-ink">Payment Successful!</h3>
                <p className="text-xs text-ink3">
                  Your academic pass has been instantly authenticated and activated.
                </p>
              </div>

              {/* Receipt Snippet Card */}
              <div className="bg-surface2 rounded-2xl border border-border p-4 max-w-md mx-auto text-left space-y-2.5 text-xs">
                <div className="flex justify-between pb-2 border-b border-border">
                  <span className="text-ink3">Invoice Number</span>
                  <span className="font-mono font-bold text-ink">{completedTx.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink3">Active Plan</span>
                  <span className="font-bold uppercase text-ink">{completedTx.plan} PASS</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink3">Amount Paid</span>
                  <span className="font-bold text-emerald-600">₹{completedTx.amount} (INR)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink3">Payment Method</span>
                  <span className="uppercase text-ink">{completedTx.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink3">Transaction Ref</span>
                  <span className="font-mono text-[10px] text-ink2">{completedTx.id}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => printTaxInvoice(completedTx)}
                  className="w-full sm:w-auto px-5 py-3 bg-surface hover:bg-surface3 border border-border rounded-xl text-xs font-bold text-ink flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Download className="w-4 h-4 text-orange" />
                  <span>Download Tax Invoice (PDF)</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-6 py-3 bg-ink text-surface rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-all"
                >
                  <span>Continue Learning</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
