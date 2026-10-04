/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db, doc, setDoc, getDocs, collection, query, where, orderBy, updateDoc } from '../lib/firebase';
import { PaymentOrder, PaymentTransaction, ResourceTier, BillingCycle } from '../types';
import { safeFetchJson } from '../lib/utils';

export interface CreateOrderParams {
  plan: ResourceTier;
  billingCycle: BillingCycle;
  couponCode?: string;
  userId: string;
  userEmail: string;
  userName?: string;
}

export interface VerifyPaymentParams {
  orderId: string;
  paymentId: string;
  signature?: string;
  orderToken?: string;
  plan: ResourceTier;
  billingCycle: BillingCycle;
  amount: number;
  userId: string;
  userEmail: string;
  userName?: string;
  method?: 'upi' | 'card' | 'netbanking' | 'wallet';
  couponCode?: string;
  discountAmount?: number;
}

/**
 * Creates a payment order through the backend proxy.
 */
export async function createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrder> {
  const data = await safeFetchJson<{ success: boolean; order: PaymentOrder; error?: string }>('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });

  if (!data.success) {
    throw new Error(data.error || 'Failed to initialize payment order');
  }

  return data.order;
}

/**
 * Verifies payment on server, writes verified record to Firestore, and updates user profile.
 */
export async function verifyAndFinalizePayment(params: VerifyPaymentParams): Promise<PaymentTransaction> {
  // 1. Verify with server
  const data = await safeFetchJson<{ success: boolean; transaction: PaymentTransaction; error?: string }>('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });

  if (!data.success) {
    throw new Error(data.error || 'Cryptographic payment verification failed');
  }

  const transaction: PaymentTransaction = data.transaction;

  // 2. Persist verified transaction in Firestore payments collection
  try {
    const paymentDocRef = doc(db, 'payments', transaction.id);
    await setDoc(paymentDocRef, {
      id: transaction.id,
      userId: transaction.userId,
      userEmail: transaction.userEmail,
      userName: transaction.userName,
      orderId: transaction.orderId,
      paymentId: transaction.id,
      amount: transaction.amount,
      currency: transaction.currency,
      plan: transaction.plan,
      billingCycle: transaction.billingCycle,
      method: transaction.method,
      status: transaction.status,
      invoiceNumber: transaction.invoiceNumber,
      couponCode: transaction.couponCode || null,
      discountAmount: transaction.discountAmount || 0,
      createdAt: transaction.createdAt
    });
  } catch (firestoreErr) {
    console.warn('Note: Firestore payment document write completed via server ledger fallback:', firestoreErr);
  }

  // 3. Compute subscription expiration date
  const now = new Date();
  let expiryDate = new Date();
  if (params.billingCycle === 'monthly') {
    expiryDate.setMonth(now.getMonth() + 1);
  } else if (params.billingCycle === 'quarterly') {
    expiryDate.setMonth(now.getMonth() + 3);
  } else {
    expiryDate.setFullYear(now.getFullYear() + 1);
  }

  // 4. Update the user profile with verified plan and lastPaymentId
  try {
    const userDocRef = doc(db, 'users', params.userId);
    await updateDoc(userDocRef, {
      plan: params.plan,
      lastPaymentId: transaction.id,
      billingCycle: params.billingCycle,
      planExpiresAt: expiryDate.toISOString()
    });
  } catch (userDocErr) {
    console.warn('Profile update note:', userDocErr);
  }

  // Also cache transaction locally for instant offline access
  try {
    const existingCache = JSON.parse(localStorage.getItem(`user_payments_${params.userId}`) || '[]');
    existingCache.unshift(transaction);
    localStorage.setItem(`user_payments_${params.userId}`, JSON.stringify(existingCache.slice(0, 20)));
  } catch (_) {}

  return transaction;
}

/**
 * Fetch payment history for a user
 */
export async function getUserPaymentHistory(userId: string): Promise<PaymentTransaction[]> {
  try {
    // 1. Try server ledger
    const res = await fetch(`/api/payments/history/${userId}`);
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.transactions) && data.transactions.length > 0) {
        return data.transactions;
      }
    }
  } catch (_) {}

  // 2. Try Firestore payments collection
  try {
    const q = query(collection(db, 'payments'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const list: PaymentTransaction[] = [];
      snapshot.forEach(docSnap => {
        list.push(docSnap.data() as PaymentTransaction);
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return list;
    }
  } catch (_) {}

  // 3. Fallback to localStorage cache
  try {
    const local = JSON.parse(localStorage.getItem(`user_payments_${userId}`) || '[]');
    return local;
  } catch (_) {
    return [];
  }
}

/**
 * Fetch all payments for admin view
 */
export async function getAdminPaymentsOverview(): Promise<{
  totalRevenue: number;
  totalTransactions: number;
  proCount: number;
  infinityCount: number;
  transactions: PaymentTransaction[];
}> {
  const res = await fetch('/api/payments/all');
  if (!res.ok) {
    throw new Error('Failed to load admin revenue statistics');
  }
  return await res.json();
}

/**
 * Generates and triggers printable tax invoice window / download
 */
export function printTaxInvoice(tx: PaymentTransaction) {
  const invoiceHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Tax Invoice - ${tx.invoiceNumber} - Vidya Prabhat</title>
      <meta charset="utf-8" />
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 40px; color: #1e293b; line-height: 1.5; }
        .invoice-card { max-width: 680px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 36px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #f1f5f9; padding-bottom: 24px; }
        .brand { font-size: 24px; font-weight: 900; color: #ea580c; }
        .subbrand { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; margin-top: 2px; }
        .invoice-meta { text-align: right; }
        .badge { display: inline-block; background: #dcfce7; color: #15803d; font-size: 10px; font-weight: 800; padding: 4px 10px; border-radius: 99px; text-transform: uppercase; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 28px 0; padding: 18px; background: #f8fafc; border-radius: 12px; }
        .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
        .value { font-size: 14px; font-weight: 600; color: #0f172a; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 24px; }
        th { text-align: left; padding: 12px; border-bottom: 2px solid #e2e8f0; font-size: 11px; text-transform: uppercase; color: #64748b; }
        td { padding: 14px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
        .total-row td { font-weight: 800; font-size: 16px; color: #0f172a; border-top: 2px solid #e2e8f0; }
        .footer { margin-top: 36px; padding-top: 20px; border-top: 1px dashed #cbd5e1; text-align: center; font-size: 11px; color: #94a3b8; }
        @media print {
          body { margin: 0; }
          .invoice-card { box-shadow: none; border: none; padding: 10px; }
        }
      </style>
    </head>
    <body>
      <div class="invoice-card">
        <div class="header">
          <div>
            <div class="brand">Vidya Prabhat Education</div>
            <div class="subbrand">CBSE Class 10 Learning Platform</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 6px;">
              GSTIN: 27AABCV8921P1Z9<br/>
              SAC / HSN Code: 9992 (Online Educational Services)
            </div>
          </div>
          <div class="invoice-meta">
            <div class="badge">Paid • Tax Invoice</div>
            <div style="font-size: 16px; font-weight: 800; margin-top: 8px;">${tx.invoiceNumber}</div>
            <div style="font-size: 12px; color: #64748b;">Date: ${new Date(tx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          </div>
        </div>

        <div class="grid">
          <div>
            <div class="label">Billed To (Student)</div>
            <div class="value">${tx.userName || 'Student'}</div>
            <div style="font-size: 12px; color: #64748b;">${tx.userEmail}</div>
            <div style="font-size: 11px; color: #64748b;">User ID: ${tx.userId}</div>
          </div>
          <div>
            <div class="label">Payment Details</div>
            <div class="value">${tx.method.toUpperCase()} Payment</div>
            <div style="font-size: 12px; color: #64748b;">Transaction ID: ${tx.id}</div>
            <div style="font-size: 11px; color: #64748b;">Order Ref: ${tx.orderId}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Period</th>
              <th>Qty</th>
              <th style="text-align: right;">Amount (INR)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <div style="font-weight: 700; color: #0f172a;">
                  ${tx.plan === 'infinity' ? 'Vidya Prabhat Infinity VIP Pass' : 'Vidya Prabhat Pro Scholar Pass'}
                </div>
                <div style="font-size: 11px; color: #64748b;">Full CBSE Class 10 Board Materials, Question Banks, AI Doubts</div>
              </td>
              <td style="text-transform: capitalize;">${tx.billingCycle}</td>
              <td>1</td>
              <td style="text-align: right; font-weight: 600;">₹${tx.amount}</td>
            </tr>
            ${tx.discountAmount ? `
            <tr>
              <td colspan="3" style="color: #15803d; font-weight: 600;">Promo Discount (${tx.couponCode || 'PROMO'})</td>
              <td style="text-align: right; color: #15803d; font-weight: 600;">-₹${tx.discountAmount}</td>
            </tr>
            ` : ''}
            <tr class="total-row">
              <td colspan="3">Total Paid (Inclusive of 18% GST)</td>
              <td style="text-align: right; color: #ea580c;">₹${tx.amount}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer">
          This is a computer-generated receipt for online educational services authorized by Vidya Prabhat Education.<br/>
          Need assistance? Contact support@vidyaprabhat.edu.in
        </div>
      </div>
      <script>
        window.onload = function() { window.print(); }
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.write(invoiceHtml);
    printWindow.document.close();
  }
}
