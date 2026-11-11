export type AffiliateStatus = "pending" | "approved" | "suspended" | "rejected";
export type CommissionStatus = "earned" | "withheld" | "paid" | "reversed";

export interface Affiliate {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  referral_code: string;
  referral_link: string;
  status: AffiliateStatus;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface Earnings {
  outstanding: number;
  withheld: number;
  paid: number;
  reversed: number;
  lifetime: number;
  monthly: number;
  annual: number;
  milestones: number;
}

export interface Milestone {
  qualifyingBusinesses: number;
  qualifyingRevenue: number;
  step: number;
  bonus: number;
  reached: number;
  earnedFromMilestones: number;
  nextTarget: number;
  toNext: number;
  ladder: { target: number; reward: number; reached: boolean }[];
}

export interface SeriesPoint {
  month: string;
  monthly: number;
  annual: number;
  milestone: number;
}

export interface Referral {
  id: number;
  business: string;
  signedUpAt: string;
  plan: string | null;
  interval: "monthly" | "annual" | null;
  status: "registered" | "active" | "lapsed";
  paidTotal: number;
  paymentsCount: number;
  commissionEarned: number;
  commissionEndsAt: string | null;
  milestoneCredit: number;
}

export interface Summary {
  earnings: Earnings;
  thisMonth: number;
  milestone: Milestone;
  referrals: { registered: number; paying: number; activeMonthly: number; activeAnnual: number };
  series: SeriesPoint[];
}

export interface Commission {
  id: number;
  type: "monthly" | "annual" | "milestone" | "adjustment";
  amount: string | number;
  status: CommissionStatus;
  milestone_number: number | null;
  note: string | null;
  createdAt: string;
  Tenant?: { name: string } | null;
  SubscriptionPayment?: { plan: string; interval: string; amount: string | number; paidAt: string; reference?: string } | null;
}

export interface Payout {
  id: number;
  amount: string | number;
  reference: string | null;
  note: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name?: string | null;
  paidAt: string;
}
