import type { AffiliateStatus, Earnings, Milestone, SeriesPoint } from "../../lib/types";

export interface AffiliateRow {
  id: number;
  name: string;
  email: string;
  phone_number: string | null;
  referral_code: string;
  status: AffiliateStatus;
  createdAt: string;
  approvedAt: string | null;
  promotion_note: string | null;
  hasPayoutDetails: boolean;
  registered: number;
  paying: number;
  referredRevenue: number;
  qualifyingRevenue: number;
  milestone: Milestone;
  earnings: Earnings;
}

export type PlanState = "active" | "lapsed" | "none";

export interface BusinessPlan {
  state: PlanState;
  plan: string | null;
  interval: "monthly" | "annual" | null;
  subscriptionStatus: "inactive" | "active" | "past_due" | "cancelled" | null;
  periodEnd: string | null;
  autoRenews: boolean;
  monthlyValue: number;
}

export interface BusinessRow extends BusinessPlan {
  id: number;
  name: string;
  subdomain: string;
  status: "provisioning" | "active" | "suspended";
  ownerEmail: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  businessPhone: string | null;
  businessEmail: string | null;
  createdAt: string;
  tenantPlan: string;
  maxBranches: number;
  affiliate: { id: number; name: string; referral_code: string } | null;
  totalPaid: number;
  paymentsCount: number;
  lastPaidAt: string | null;
  trialEndsAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
}

export interface BusinessPayment {
  id: number;
  reference: string;
  plan: string;
  interval: "monthly" | "annual";
  amount: string | number;
  status: "paid" | "refunded";
  paidAt: string;
  refundedAt: string | null;
}

export interface Overview {
  affiliates: Record<AffiliateStatus, number>;
  businesses: { total: number; referred: number; paying: number };
  referredRevenue: number;
  platform: {
    onPlan: number;
    lapsed: number;
    neverPaid: number;
    plans: Record<string, number>;
    mrr: number;
    revenue: number;
    payments: number;
  };
  recentBusinesses: (BusinessPlan & { id: number; name: string; subdomain: string; createdAt: string })[];
  commissions: { outstanding: number; withheld: number; paid: number; lifetime: number };
  series: SeriesPoint[];
  topAffiliates: AffiliateRow[];
  pendingApplications: AffiliateRow[];
}
