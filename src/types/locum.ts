export type PaymentStatus = 'paid' | 'pend';

export type CurrencyCode = 'RM' | '$' | '£' | 'S$' | '€' | 'A$';

export type ChartRange = '6' | '12' | 'all' | string; // string year like '2026'

export type NavSection = 'overview' | 'shifts' | 'analytics' | 'settings';

export type ThemeMode = 'light' | 'dark' | '';

export interface LocumShift {
  id: string;
  facility: string;
  date: string; // YYYY-MM-DD
  hours: number;
  rate: number;
  incentive: number;
  status: PaymentStatus;
  department?: string;
  paymentDate?: string; // YYYY-MM-DD
  invoiceRef?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PractitionerProfile {
  name: string;
  regNo: string; // e.g., MMC / GMC / Registration number
  email: string;
  phone: string;
  bankName: string;
  bankAccount: string;
  paymentTerms: string;
  defaultNote: string;
}

export interface LedgerState {
  shifts: LocumShift[];
  cur: CurrencyCode;
  theme: ThemeMode;
  range: ChartRange;
  profile: PractitionerProfile;
}

export interface ClinicSummary {
  facility: string;
  shiftCount: number;
  totalHours: number;
  totalBase: number;
  totalIncentive: number;
  totalEarned: number;
  totalPaid: number;
  totalPending: number;
  avgRate: number;
  effectiveRate: number;
  lastShiftDate: string;
}

export interface MonthlyBucket {
  key: string; // YYYY-MM
  label: string; // e.g. Jan or Jan '26
  fullLabel: string; // e.g. January 2026
  paid: number;
  pending: number;
  total: number;
  cumulative: number;
  hours: number;
  shifts: number;
  incentive: number;
  isCurrent: boolean;
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  details?: string[];
  onConfirm: () => void | Promise<void>;
}

export const CURRENCIES: { code: CurrencyCode; label: string }[] = [
  { code: 'RM', label: 'RM (MYR)' },
  { code: '$', label: '$ (USD)' },
  { code: '£', label: '£ (GBP)' },
  { code: 'S$', label: 'S$ (SGD)' },
  { code: '€', label: '€ (EUR)' },
  { code: 'A$', label: 'A$ (AUD)' },
];

export const DEFAULT_PROFILE: PractitionerProfile = {
  name: '',
  regNo: '',
  email: '',
  phone: '',
  bankName: '',
  bankAccount: '',
  paymentTerms: 'Payable within 14 days of statement date',
  defaultNote: 'Thank you for the opportunity to provide locum coverage.',
};

export const INITIAL_STATE: LedgerState = {
  shifts: [],
  cur: 'RM',
  theme: '',
  range: '12',
  profile: DEFAULT_PROFILE,
};
