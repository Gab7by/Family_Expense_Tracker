export type ISODate = string; // 'yyyy-MM-dd', an Accra calendar day
export type DateRange = { from: ISODate; to: ISODate }; // inclusive
export type PeriodKind = "day" | "week" | "month";

export type Member = {
  id: string;
  displayName: string;
  color: string;
  active: boolean;
  sortOrder: number;
};

export type Category = {
  id: string;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
  archived: boolean;
};

export type Budget = { categoryId: string; monthlyLimitPesewas: number };

export type Expense = {
  id: string;
  description: string;
  amountPesewas: number;
  categoryId: string;
  expenseDate: ISODate;
  recordedBy: string;
  purchasedBy: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
  deletedAt: string | null;
};

export type FamilySettings = {
  familyName: string;
  currency: "GHS";
  timezone: "Africa/Accra";
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };
