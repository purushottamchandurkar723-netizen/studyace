/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db, collection, query, orderBy, getDocs, updateDoc, doc } from '../lib/firebase';
import { PaymentOrder, PaymentTransaction, ResourceTier, BillingCycle } from '../types';
import { safeFetchJson } from '../lib/utils';

export interface CreateOrderParams {
  plan: ResourceTier;
  billingCycle: BillingCycle;
  couponCode?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
}

export interface VerifyPaymentParams {
  orderId: string;
  paymentId: string;
  signature?: string;
  orderToken?: string;
  plan?: ResourceTier;
  billingCycle?: BillingCycle;
  amount?: number;
  userId?: string;
  userEmail?: string;
  userName?: string;
  method?: 'upi' | 'card' | 'netbanking' | 'wallet';
  couponCode?: string;
  discountAmount?: number;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Creates a payment order through the server (server decides price & orderToken).
 */
export async function createPaymentOrder(params: CreateOrderParams): Promise<PaymentOrder> {
  const data = await safeFetchJson<{ success: boolean; order: PaymentOrder; error?: string }>(
    '/api/payments/create-order',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan: params.plan,
        billingCycle: params.billingCycle,
        couponCode: params.couponCode,
      }),
    }
  );

  if (!data.success) {
    throw new Error(data.error || 'Failed to initialize payment order');
  }

  return data.order;
}

/**
 * Verifies payment authoritatively on the server and refreshes client cache.
 */
export async function verifyAndFinalizePayment(
  params: VerifyPaymentParams
): Promise<PaymentTransaction> {
  const data = await safeFetchJson<{
    success: boolean;
    transaction: PaymentTransaction;
    planExpiresAt?: string;
    sessionToken?: string;
    error?: string;
  }>('/api/payments/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      orderId: params.orderId,
      paymentId: params.paymentId,
      signature: params.signature,
      orderToken: params.orderToken,
      method: params.method || 'upi',
    }),
  });

  if (!data.success) {
    throw new Error(data.error || 'Cryptographic payment verification failed');
  }

  if (data.sessionToken && data.sessionToken.startsWith('sess_')) {
    try {
      localStorage.setItem('vidypath_session_token', data.sessionToken);
    } catch {
      // Ignore storage failure
    }
  }

  const transaction: PaymentTransaction = {
    ...data.transaction,
    ...(data.planExpiresAt ? { planExpiresAt: data.planExpiresAt } : {}),
  } as PaymentTransaction & { planExpiresAt?: string };

  const targetUid = transaction.userId || params.userId;
  if (targetUid) {
    try {
      const existingCache = JSON.parse(
        localStorage.getItem(`user_payments_${targetUid}`) || '[]'
      );
      existingCache.unshift(transaction);
      localStorage.setItem(
        `user_payments_${targetUid}`,
        JSON.stringify(existingCache.slice(0, 20))
      );
    } catch {
      // Ignore storage failure
    }
  }

  return transaction;
}

/**
 * Cancels the active subscription on the server.
 */
export async function cancelSubscription(): Promise<void> {
  const data = await safeFetchJson<{
    success: boolean;
    plan: string;
    sessionToken?: string;
  }>('/api/payments/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (data.sessionToken && data.sessionToken.startsWith('sess_')) {
    try {
      localStorage.setItem('vidypath_session_token', data.sessionToken);
    } catch {
      // Ignore storage failure
    }
  }
}

/**
 * Retrieves server-authoritative subscription entitlement.
 */
export async function fetchServerEntitlement(): Promise<{
  plan: ResourceTier;
  billingCycle: BillingCycle | null;
  planExpiresAt: string | null;
} | null> {
  try {
    const data = await safeFetchJson<{
      success: boolean;
      plan: ResourceTier;
      billingCycle: BillingCycle | null;
      planExpiresAt: string | null;
    }>('/api/payments/entitlement');
    if (data.success) {
      return {
        plan: data.plan,
        billingCycle: data.billingCycle,
        planExpiresAt: data.planExpiresAt,
      };
    }
  } catch {
    // Offline fallback
  }
  return null;
}

/**
 * Fetch payment history for a user from authoritative backend API
 */
export async function getUserPaymentHistory(userId: string): Promise<PaymentTransaction[]> {
  try {
    const data = await safeFetchJson<{
      success: boolean;
      transactions: PaymentTransaction[];
    }>(`/api/payments/history/${encodeURIComponent(userId)}`);
    if (data.success && Array.isArray(data.transactions)) {
      return data.transactions;
    }
  } catch {
    // Fall back to Firestore read if online or local cache
  }

  try {
    const q = query(
      collection(db, 'payments'),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const list: PaymentTransaction[] = [];
      snapshot.forEach((docSnap) => {
        const tx = docSnap.data() as PaymentTransaction;
        if (tx.userId === userId) list.push(tx);
      });
      if (list.length > 0) return list;
    }
  } catch {
    // Ignore permission or network fallback
  }

  try {
    return JSON.parse(localStorage.getItem(`user_payments_${userId}`) || '[]');
  } catch {
    return [];
  }
}

/**
 * Fetch all payments for owner view (paginated)
 */
export async function getAdminPaymentsOverview(page = 1, limit = 25): Promise<{
  totalRevenue: number;
  totalTransactions: number;
  proCount: number;
  infinityCount: number;
  transactions: PaymentTransaction[];
}> {
  return await safeFetchJson(
    `/api/payments/all?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`
  );
}

/**
 * Generates and triggers printable tax invoice window with HTML-escaped fields
 */
export function printTaxInvoice(tx: PaymentTransaction) {
  const safeInvoiceNumber = escapeHtml(tx.invoiceNumber);
  const safeName = escapeHtml(tx.userName || 'Student');
  const safeEmail = escapeHtml(tx.userEmail);
  const safeUserId = escapeHtml(tx.userId);
  const safeMethod = escapeHtml((tx.method || 'upi').toUpperCase());
  const safeTxId = escapeHtml(tx.id);
  const safeOrderId = escapeHtml(tx.orderId);
  const safeCycle = escapeHtml(tx.billingCycle);
  const safePlanLabel =
    tx.plan === 'infinity' ? 'Padhlo Infinity VIP Pass' : 'Padhlo Pro Scholar Pass';
  const safeCoupon = escapeHtml(tx.couponCode || 'PROMO');
  const safeAmount = escapeHtml(tx.amount);
  const safeDiscount = Number(tx.discountAmount) || 0;
  const safeDate = escapeHtml(
    new Date(tx.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  );

  const invoiceHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Tax Invoice - ${safeInvoiceNumber} - Padhlo</title>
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
            <div class="brand">Padhlo Education</div>
            <div class="subbrand">CBSE Class 10 Learning Platform</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 6px;">
              GSTIN: 27AABCV8921P1Z9<br/>
              SAC / HSN Code: 9992 (Online Educational Services)
            </div>
          </div>
          <div class="invoice-meta">
            <div class="badge">Paid • Tax Invoice</div>
            <div style="font-size: 16px; font-weight: 800; margin-top: 8px;">${safeInvoiceNumber}</div>
            <div style="font-size: 12px; color: #64748b;">Date: ${safeDate}</div>
          </div>
        </div>

        <div class="grid">
          <div>
            <div class="label">Billed To (Student)</div>
            <div class="value">${safeName}</div>
            <div style="font-size: 12px; color: #64748b;">${safeEmail}</div>
            <div style="font-size: 11px; color: #64748b;">User ID: ${safeUserId}</div>
          </div>
          <div>
            <div class="label">Payment Details</div>
            <div class="value">${safeMethod} Payment</div>
            <div style="font-size: 12px; color: #64748b;">Transaction ID: ${safeTxId}</div>
            <div style="font-size: 11px; color: #64748b;">Order Ref: ${safeOrderId}</div>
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
                  ${safePlanLabel}
                </div>
                <div style="font-size: 11px; color: #64748b;">Full CBSE Class 10 Board Materials, Question Banks, AI Doubts</div>
              </td>
              <td style="text-transform: capitalize;">${safeCycle}</td>
              <td>1</td>
              <td style="text-align: right; font-weight: 600;">₹${safeAmount}</td>
            </tr>
            ${
              safeDiscount > 0
                ? `
            <tr>
              <td colspan="3" style="color: #15803d; font-weight: 600;">Promo Discount (${safeCoupon})</td>
              <td style="text-align: right; color: #15803d; font-weight: 600;">-₹${escapeHtml(safeDiscount)}</td>
            </tr>
            `
                : ''
            }
            <tr class="total-row">
              <td colspan="3">Total Paid (Inclusive of 18% GST)</td>
              <td style="text-align: right; color: #ea580c;">₹${safeAmount}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer">
          This is a computer-generated receipt for online educational services authorized by Padhlo Education.<br/>
          Need assistance? Contact support@vidyaprabhat.edu.in
        </div>
      </div>
      <script>
        window.onload = function() { window.print(); }
      </script>
    </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'noopener,noreferrer');
  if (printWindow) {
    printWindow.document.write(invoiceHtml);
    printWindow.document.close();
  }
}

export async function adminOverrideUserPlan(
  userId: string,
  plan: ResourceTier
): Promise<void> {
  await updateDoc(doc(db, 'users', userId), { plan });
}
