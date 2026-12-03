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
  // "partner" = growth partner on its own terms; everyone else "affiliate".
  kind: AffiliateKind;
  partner_started_at: string | null;
  partner_ended_at: string | null;
  partner_end_reason: "normal" | "breach" | null;
  tail_bought_out_at: string | null;
}

export type AffiliateKind = "affiliate" | "partner";

export interface Earnings {
  outstanding: number;
  withheld: number;
  paid: number;
  reversed: number;
  lifetime: number;
  monthly: number;
  annual: number;
  milestones: number;
  // Growth partners: the 30%, the 10% and any buyout.
  share: number;
  tail: number;
  buyout: number;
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
  type: "monthly" | "annual" | "milestone" | "adjustment" | "partner_share" | "partner_tail" | "buyout";
  rate?: string | number | null;
  net_amount?: string | number | null;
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

// ---- Growth partners -------------------------------------------------------

export interface PartnerTerms {
  startedAt: string | null;
  startDateSet: boolean;
  shareStartsAt: string;
  shareRate: number;
  shareMonths: number;
  tailRate: number;
  minPayout: number;
  buyoutMonths: number;
  tailBoughtOutAt: string | null;
  endedAt: string | null;
  endReason: "normal" | "breach" | null;
}

export interface PartnerCustomer {
  id: number;
  business: string;
  signedUpAt: string;
  plan: string | null;
  interval: "monthly" | "annual" | null;
  status: "registered" | "active" | "lapsed";
  paymentsCount: number;
  paidTotal: number;
  netTotal: number;
  firstPaidAt: string | null;
  shareEndsAt: string | null;
  // The rate this business's next payment earns (0.3, 0.1 or 0).
  rateNow: number;
  earnedShare: number;
  earnedTail: number;
  earned: number;
}

export interface PartnerSeriesPoint {
  month: string;
  share: number;
  tail: number;
  buyout: number;
}

export interface BuyoutQuote {
  from: string;
  to: string;
  monthlyAverage: number;
  months: number;
  amount: number;
}

export interface PartnerSummary {
  terms: PartnerTerms;
  earnings: Earnings;
  thisMonth: number;
  customers: { registered: number; paying: number; active: number; atShareRate: number; atTailRate: number };
  series: PartnerSeriesPoint[];
  buyout: BuyoutQuote | null;
}

export type StatementPhase = "share" | "tail" | "before_start" | "bought_out" | "ended" | "refunded" | "none";

export interface Statement {
  month: string;
  partner: { name: string; referral_code: string };
  terms: PartnerTerms;
  lines: {
    paymentId: number;
    paidAt: string;
    business: string;
    plan: string;
    interval: "monthly" | "annual";
    amount: number;
    status: "paid" | "refunded";
    net: number;
    rate: number;
    share: number;
    commissionStatus: CommissionStatus | null;
    phase: StatementPhase;
  }[];
  other: { id: number; type: "buyout" | "adjustment"; amount: number; status: CommissionStatus; note: string | null; createdAt: string }[];
  payouts: { id: number; amount: number; reference: string | null; paidAt: string }[];
  totals: { collected: number; net: number; share: number; other: number; paidOut: number };
}

// ---- Programme Managers ------------------------------------------------------

export interface Manager {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  code: string;
  recruit_link: string;
  status: "active" | "suspended" | "ended";
  started_at: string;
  ended_at: string | null;
  end_reason: "normal" | "fraud" | null;
  advance_active: boolean;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
}

export interface ManagerTerms {
  overrideRate: number;
  secondYearRate: number;
  advanceFloor: number;
  advanceMonths: number;
  activationBonus: number;
  activationThreshold: number;
  activationWithinDays: number;
  qualityPerCriterion: number;
  qualityCriteria: { key: string; label: string }[];
  revenueMilestones: { level: number; bonus: number }[];
  affiliateMilestones: { level: number; bonus: number }[];
  minPayout: number;
}

export interface ManagedAffiliate {
  id: number;
  name: string;
  email: string;
  phone_number: string | null;
  referral_code: string;
  status: AffiliateStatus;
  recruited: boolean;
  joinedAt: string;
  approvedAt: string | null;
  referred: number;
  paying: number;
  revenueThisMonth: number;
  revenueTotal: number;
  youEarned: number;
  activeThisQuarter: boolean;
  activation: null | { state: "earned" | "due" | "missed" | "in_progress" | "not_approved"; progress?: number; until?: string };
}

export interface MilestoneStep {
  level: number;
  bonus: number;
  earned: boolean;
  reached: boolean;
}

export interface ManagerSeriesPoint {
  month: string;
  override: number;
  second_year: number;
  bonuses: number;
  advance: number;
}

export interface ManagerSummary {
  manager: Manager;
  terms: ManagerTerms;
  earnings: { outstanding: number; paid: number; lifetime: number; byType: Record<string, number> };
  thisMonth: { month: string; managedRevenue: number; lastMonthRevenue: number; earned: number; monthNo: number; advanceApplies: boolean };
  advanceBalance: number;
  activeAffiliates: { quarter: string; count: number };
  milestones: { revenue: MilestoneStep[]; affiliates: MilestoneStep[] };
  affiliates: { total: number; approved: number; recruited: number; list: ManagedAffiliate[] };
  pendingApplications: number;
  lastClosedMonth: string | null;
  series: ManagerSeriesPoint[];
}

export type ManagerEarningType = "override" | "second_year" | "activation" | "quality" | "milestone" | "advance" | "advance_recovery" | "adjustment";

export interface ManagerStatement {
  month: string;
  closed: boolean;
  managedRevenue: number;
  totals: { override: number; second_year: number; bonuses: number; advance: number; adjustments: number; total: number; paidOut: number };
  lines: {
    id: number;
    type: ManagerEarningType;
    status: "earned" | "paid" | "reversed";
    amount: number;
    note: string | null;
    affiliate: string | null;
    business: string | null;
    payment: { amount: number; plan: string; interval: string; paidAt: string } | null;
    createdAt: string;
  }[];
  payouts: { id: number; amount: number; reference: string | null; paidAt: string }[];
}
