export type BirthMode = 'date' | 'age';

export type VehicleType = 'bicycle' | 'scooter' | 'motorcycle' | 'car' | 'minibus';

export interface VehicleOption {
  id: VehicleType;
  label: string;
  code: string;
}

export interface PassportData {
  id: number;
  clientSecret: string;
  password: string;
  firstName: string;
  lastName: string;
  birthMode: BirthMode;
  /** Normalized YYYY-MM-DD or YYYY-MM when birthMode === 'date' */
  birthDate: string;
  /** Raw text as user entered */
  birthRaw: string;
  /** Base integer age when birthMode === 'age' */
  baseAge: number | null;
  /** Calendar year when baseAge was recorded (increments every Jan 1) */
  createdYear: number;
  /** Exact timestamp of passport creation */
  createdAt: string;
  /** Data URL image */
  photoDataUrl: string;
}

export interface DriverLicenseData {
  licenseId: string; // separate ID for the vehicle/license, e.g. "11/1"
  vehicleType: VehicleType;
  vehicleLabel: string;
  holderName: string; // separate name for driver license
  status: 'pending' | 'approved';
  requestedAt: string;
  approvedAt?: string;
}

export interface LicenseCooldown {
  blockedUntil: string; // ISO timestamp
  rejectCount: number; // increments on each rejection (10 min cooldown)
}

export interface LoginApprovalRequest {
  requestId: string;
  deviceLabel: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface LicenseNotification {
  notifId: string;
  citizenId: number;
  vehicleType: VehicleType;
  vehicleLabel: string;
  holderName: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface DocumentField {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
}

export interface DocumentTemplate {
  id: string;
  title: string;
  description: string;
  accentColor: string;
  fields: DocumentField[];
  active: boolean;
  createdAt: string;
}

export interface IssuedDocument {
  templateId: string;
  title: string;
  accentColor: string;
  values: Record<string, string>;
  photoDataUrl: string;
  issuedAt: string;
  needsPhotoUpdate?: boolean;
}

export type TransactionType = 'initial_bonus' | 'salary' | 'fine_paid';

export interface LedgerTransaction {
  txId: string;
  citizenId: number;
  type: TransactionType;
  amount: number; // positive for credit, negative for debit
  label: string;
  createdAt: string;
}

export interface FineRecord {
  fineId: string;
  citizenId: number;
  amount: number;
  reason: string;
  createdAt: string;
  paid: boolean;
  paidTxId?: string;
}

export interface ServerCitizenRecord {
  passport: PassportData;
  driverLicense: DriverLicenseData | null;
  driverLicenses?: DriverLicenseData[];
  licenseCooldown: LicenseCooldown | null;
  documents: IssuedDocument[];
  balance: number;
  transactions: LedgerTransaction[];
  pendingFines: FineRecord[];
  photoWarningAll: boolean;
  photoWarningDocs: string[];
  pendingDelete: boolean;
  isBlocked: boolean;
  loginRequests: LoginApprovalRequest[];
  deviceKeys?: string[];
  lastSeenAt: string;
}

export interface LocalClientState {
  passport: PassportData | null;
  driverLicense: DriverLicenseData | null;
  driverLicenses?: DriverLicenseData[];
  licenseCooldown: LicenseCooldown | null;
  documents: IssuedDocument[];
  availableTemplates: DocumentTemplate[];
  balance: number;
  appliedTxIds: string[];
  pendingFines: FineRecord[];
  photoWarningAll: boolean;
  photoWarningDocs: string[];
  isBlocked: boolean;
  loginRequests: LoginApprovalRequest[];
  waitingLoginApproval: {
    citizenId: number;
    requestId: string;
    password: string;
  } | null;
  lastSyncedAt: string | null;
  syncMessage: string | null;
}

export interface SimulatedServerState {
  nextSuggestedId: number;
  nextLicenseSeq: number;
  citizens: Record<number, ServerCitizenRecord>;
  licenseNotifications: LicenseNotification[];
  templates: DocumentTemplate[];
  globalLedger: LedgerTransaction[];
  serverIp: string;
}

export type WorkspaceTab = 'client' | 'admin' | 'templates' | 'code';
export type AdminScreenMode = 'check' | 'browse';
