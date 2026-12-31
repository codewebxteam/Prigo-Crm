import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface BillingCategoryStats {
  volume: number;
  cost: number;
}

interface BillingResponse {
  ok: boolean;
  metaBillingUrl: string;
  analytics: {
    wabaId: string;
    wabaName: string;
    currency: string;
    totalSent: number;
    totalDelivered: number;
    totalVolume: number;
    freeVolume: number;
    paidVolume: number;
    totalCost: number;
    byCategory: Record<string, BillingCategoryStats>;
  };
  wallet: {
    totalToppedUp: number;
    trackedSpend: number;
    estimatedBalance: number | null;
    topups: Array<{
      id: string;
      amount: number;
      note: string;
      createdBy: string;
      createdAt: string | null;
    }>;
  };
}

const PRESET_AMOUNTS = [500, 1000, 2000, 5000];

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function WhatsAppWalletSection() {
  const [data, setData] = useState<BillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showLogForm, setShowLogForm] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const savingRef = useRef(false);
  const deletingRef = useRef(false);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<BillingResponse>('/api/whatsapp/billing');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Meta billing');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<BillingResponse>('/api/whatsapp/billing')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to fetch Meta billing');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    setFormError(null);
    const num = Number(amountInput);
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Valid ₹ amount enter karein.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await apiRequest('/api/whatsapp/wallet/topup', {
        method: 'POST',
        body: JSON.stringify({ amount: num, note: noteInput.trim() }),
      });
      setAmountInput('');
      setNoteInput('');
      setShowLogForm(false);
      await loadBilling();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to log recharge');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeletingId(id);
    try {
      await apiRequest(`/api/whatsapp/wallet/topup/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      await loadBilling();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete entry');
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  };

  const metaBillingUrl =
    data?.metaBillingUrl ||
    'https://business.facebook.com/latest/billing_hub/accounts/details/?asset_id=1047994277733655&business_id=2463176240876924&payment_account_id=2197108710901766&placement=BILLING_HUB&payment_method_id=';

  const analytics = data?.analytics;
  const wallet = data?.wallet;

  return (
    <section className="space-y-4 rounded-2xl border border-[#008069]/20 bg-white p-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-[#075E54]">
            <Wallet className="h-4 w-4" />
            WhatsApp Wallet &amp; Meta Spend
          </h2>
          <p className="mt-0.5 text-[11px] text-[#667781]">
            Asli Meta API usage &amp; spend (30 days) — direct recharge official Meta Billing Hub se hota hai.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={loadBilling}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#f0f2f5] px-3 py-1.5 text-xs font-semibold text-[#111b21] hover:bg-[#e9edef] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-[#f8fafb] py-8 text-xs text-[#667781]">
          <Loader2 className="h-4 w-4 animate-spin text-[#008069]" />
          Loading live spend from Meta...
        </div>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl bg-[#e7fce3]/60 p-3 ring-1 ring-[#008069]/20">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#008069]">
                Est. Balance
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#075E54]">
                {wallet?.estimatedBalance !== null && wallet?.estimatedBalance !== undefined
                  ? formatInr(wallet.estimatedBalance)
                  : '—'}
              </p>
              <p className="mt-0.5 text-[10px] text-[#54656f]">
                {wallet?.estimatedBalance !== null && wallet?.estimatedBalance !== undefined
                  ? 'Logged − Meta spend'
                  : 'Log Meta recharge'}
              </p>
            </div>

            <div className="rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#667781]">
                Meta Spend (30d)
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#111b21]">
                {formatInr(analytics?.totalCost ?? 0)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#667781]">
                Live from Meta API
              </p>
            </div>

            <div className="rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#667781]">
                Sent / Delivered
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#111b21]">
                {analytics?.totalSent ?? 0}
                <span className="ml-1 text-xs font-semibold text-[#008069]">
                  / {analytics?.totalDelivered ?? 0}
                </span>
              </p>
              <p className="mt-0.5 text-[10px] text-[#667781]">Last 30 days</p>
            </div>

            <div className="rounded-xl bg-[#f8fafb] p-3 ring-1 ring-[#e9edef]">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#667781]">
                Free / Paid Msgs
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#111b21]">
                {analytics?.freeVolume ?? 0}
                <span className="ml-1 text-xs font-semibold text-amber-700">
                  / {analytics?.paidVolume ?? 0}
                </span>
              </p>
              <p className="mt-0.5 text-[10px] text-[#667781]">
                1,000 service/mo free
              </p>
            </div>
          </div>

          {/* Category Spend Pills */}
          {analytics && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['SERVICE', 'Service (Replies)'],
                  ['UTILITY', 'Utility'],
                  ['MARKETING', 'Marketing'],
                  ['AUTHENTICATION', 'Auth / OTP'],
                ] as const
              ).map(([key, label]) => {
                const stat = analytics.byCategory[key] || { volume: 0, cost: 0 };
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-[#f8fafb] px-3 py-2 text-[11px] ring-1 ring-[#f0f2f5]"
                  >
                    <p className="font-semibold text-[#54656f]">{label}</p>
                    <p className="mt-0.5 font-bold tabular-nums text-[#111b21]">
                      {stat.volume} msgs • {formatInr(stat.cost)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={metaBillingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#075E54]"
            >
              <IndianRupee className="h-3.5 w-3.5" />
              Recharge on Meta Billing Hub
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setShowLogForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e7fce3] px-4 py-2.5 text-xs font-bold text-[#075E54] transition hover:bg-[#d9fdd3]"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Meta Recharge
            </button>
          </div>

          <p className="rounded-xl bg-[#f8fafb] px-3 py-2 text-[11px] leading-relaxed text-[#667781]">
            <strong className="text-[#111b21]">Note:</strong> Meta security ke liye third-party CRM ko direct UPI recharge ya exact live wallet read API nahi deta. Upar wala <strong>Meta Spend</strong> aur <strong>Sent/Delivered</strong> seedha Meta API se live hai; Meta par recharge karne ke baad yahan amount log karoge toh <strong>Est. Balance</strong> khud minus hota rahega.
          </p>

          {/* Inline Log Recharge Form */}
          {showLogForm && (
            <form
              onSubmit={handleLogRecharge}
              className="space-y-3 rounded-2xl border border-[#e9edef] bg-[#f8fafb] p-4"
            >
              <p className="text-xs font-bold text-[#111b21]">
                Record Recharge Made on Meta (for Balance Tracking)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                      amountInput === String(amt)
                        ? 'bg-[#008069] text-white ring-[#008069]'
                        : 'bg-white text-[#54656f] ring-[#d1d7db] hover:bg-[#e7fce3]'
                    }`}
                  >
                    {formatInr(amt)}
                  </button>
                ))}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="Amount (₹)"
                  className="rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs font-semibold focus:border-[#008069] focus:outline-none"
                />
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Note (e.g. UPI recharge on Meta)"
                  className="rounded-xl border border-[#e9edef] bg-white px-3 py-2 text-xs focus:border-[#008069] focus:outline-none"
                />
              </div>
              {formError && (
                <p className="text-[11px] font-semibold text-rose-600">{formError}</p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] px-4 py-2 text-xs font-bold text-white hover:bg-[#075E54] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Entry
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogForm(false)}
                  className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#54656f] ring-1 ring-[#e9edef]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Logged Recharges History */}
          {wallet && wallet.topups.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#54656f]">
                Logged Recharges (Total: {formatInr(wallet.totalToppedUp)})
              </p>
              <div className="divide-y divide-[#f0f2f5] overflow-hidden rounded-xl border border-[#e9edef] bg-[#f8fafb]">
                {wallet.topups.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#008069]">
                        +{formatInr(item.amount)}
                      </span>
                      <span className="ml-2 text-[#54656f]">{item.note}</span>
                      <span className="ml-2 text-[10px] text-[#8696a0]">
                        {formatDate(item.createdAt)} • {item.createdBy}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteEntry(item.id)}
                      aria-label="Remove recharge entry"
                      className="rounded-lg p-1 text-[#667781] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
                    >
                      {deletingId === item.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
