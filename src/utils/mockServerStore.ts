import {
  DocumentTemplate,
  DriverLicenseData,
  FineRecord,
  IssuedDocument,
  LedgerTransaction,
  LicenseNotification,
  LocalClientState,
  PassportData,
  ServerCitizenRecord,
  SimulatedServerState,
  VehicleType,
} from '../types/passport';
import {
  DEFAULT_SERVER_IP,
  INITIAL_CREATION_BONUS,
  MIN_PASSPORT_ID,
  findNearestFreeId,
  findSmallestFreeId,
  generateClientSecret,
  generateTxId,
} from './passportMath';
import {
  SAMPLE_PHOTO_MAKSYM,
  SAMPLE_PHOTO_OLENA,
  SAMPLE_PHOTO_TARAS,
} from './samplePhotos';
import { getVehicleOption } from './vehicles';

const SERVER_STORAGE_KEY = 'passport_system_server_v2';
const CLIENT_STORAGE_KEY = 'passport_system_client_v2';

export const DEFAULT_TEMPLATES: DocumentTemplate[] = [];

function createSeedServerState(): SimulatedServerState {
  const nowIso = new Date().toISOString();

  const p11: PassportData = {
    id: 11,
    clientSecret: 'seed_secret_11',
    password: '111',
    firstName: 'Тарас',
    lastName: 'Шевчук',
    birthMode: 'date',
    birthDate: '2001-05-14',
    birthRaw: '14.05.2001',
    baseAge: null,
    createdYear: 2026,
    createdAt: '2026-01-12T10:15:00.000Z',
    photoDataUrl: SAMPLE_PHOTO_TARAS,
  };
  const p12: PassportData = {
    id: 12,
    clientSecret: 'seed_secret_12',
    password: '222',
    firstName: 'Олена',
    lastName: 'Коваль',
    birthMode: 'date',
    birthDate: '1998-11-03',
    birthRaw: '03.11.1998',
    baseAge: null,
    createdYear: 2026,
    createdAt: '2026-02-04T14:22:00.000Z',
    photoDataUrl: SAMPLE_PHOTO_OLENA,
  };
  const p13: PassportData = {
    id: 13,
    clientSecret: 'seed_secret_13',
    password: '333',
    firstName: 'Максим',
    lastName: 'Бондар',
    birthMode: 'age',
    birthDate: '',
    birthRaw: '21',
    baseAge: 21,
    createdYear: 2026,
    createdAt: '2026-03-19T09:05:00.000Z',
    photoDataUrl: SAMPLE_PHOTO_MAKSYM,
  };

  const tx11: LedgerTransaction = {
    txId: 'tx_seed_11_init',
    citizenId: 11,
    type: 'initial_bonus',
    amount: INITIAL_CREATION_BONUS,
    label: 'Створення паспорта',
    createdAt: p11.createdAt,
  };
  const tx11Sal: LedgerTransaction = {
    txId: 'tx_seed_11_sal',
    citizenId: 11,
    type: 'salary',
    amount: 45,
    label: 'Зарплата',
    createdAt: nowIso,
  };
  const tx12: LedgerTransaction = {
    txId: 'tx_seed_12_init',
    citizenId: 12,
    type: 'initial_bonus',
    amount: INITIAL_CREATION_BONUS,
    label: 'Створення паспорта',
    createdAt: p12.createdAt,
  };
  const tx13: LedgerTransaction = {
    txId: 'tx_seed_13_init',
    citizenId: 13,
    type: 'initial_bonus',
    amount: INITIAL_CREATION_BONUS,
    label: 'Створення паспорта',
    createdAt: p13.createdAt,
  };

  const fine12: FineRecord = {
    fineId: 'fine_seed_12_01',
    citizenId: 12,
    amount: 10,
    reason: 'Перевищення швидкості',
    createdAt: nowIso,
    paid: false,
  };

  const dl11: DriverLicenseData = {
    licenseId: '1/1',
    vehicleType: 'bicycle',
    vehicleLabel: 'Велосипед',
    holderName: 'Тарас Шевчук',
    status: 'approved',
    requestedAt: '2026-02-01T10:00:00.000Z',
    approvedAt: '2026-02-01T10:15:00.000Z',
  };

  const dl13Pending: DriverLicenseData = {
    licenseId: '1/2',
    vehicleType: 'car',
    vehicleLabel: 'Машина',
    holderName: 'Максим Бондар',
    status: 'pending',
    requestedAt: nowIso,
  };

  const pendingNotif: LicenseNotification = {
    notifId: 'dl_notif_seed_13',
    citizenId: 13,
    vehicleType: 'car',
    vehicleLabel: 'Машина',
    holderName: 'Максим Бондар',
    createdAt: nowIso,
    status: 'pending',
  };

  return {
    nextSuggestedId: 14,
    nextLicenseSeq: 3,
    serverIp: DEFAULT_SERVER_IP,
    templates: DEFAULT_TEMPLATES,
    licenseNotifications: [pendingNotif],
    globalLedger: [tx11, tx11Sal, tx12, tx13],
    citizens: {
      11: {
        passport: p11,
        driverLicense: dl11,
        licenseCooldown: null,
        documents: [],
        balance: 75,
        transactions: [tx11, tx11Sal],
        pendingFines: [],
        photoWarningAll: false,
        photoWarningDocs: [],
        pendingDelete: false,
        isBlocked: false,
        loginRequests: [],
        lastSeenAt: nowIso,
      },
      12: {
        passport: p12,
        driverLicense: null,
        licenseCooldown: null,
        documents: [],
        balance: 30,
        transactions: [tx12],
        pendingFines: [fine12],
        photoWarningAll: true,
        photoWarningDocs: [],
        pendingDelete: false,
        isBlocked: false,
        loginRequests: [],
        lastSeenAt: nowIso,
      },
      13: {
        passport: p13,
        driverLicense: dl13Pending,
        licenseCooldown: null,
        documents: [],
        balance: 30,
        transactions: [tx13],
        pendingFines: [],
        photoWarningAll: false,
        photoWarningDocs: [],
        pendingDelete: false,
        isBlocked: false,
        loginRequests: [],
        lastSeenAt: nowIso,
      },
    },
  };
}

export function loadServerState(): SimulatedServerState {
  try {
    const raw = localStorage.getItem(SERVER_STORAGE_KEY);
    if (!raw) {
      const seed = createSeedServerState();
      saveServerState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as SimulatedServerState;
    if (!parsed || typeof parsed !== 'object' || !parsed.citizens) {
      throw new Error('Invalid state');
    }
    return parsed;
  } catch {
    const seed = createSeedServerState();
    saveServerState(seed);
    return seed;
  }
}

export function saveServerState(state: SimulatedServerState): void {
  try {
    localStorage.setItem(SERVER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetServerStateToEmpty(): SimulatedServerState {
  const empty: SimulatedServerState = {
    nextSuggestedId: MIN_PASSPORT_ID,
    nextLicenseSeq: 1,
    serverIp: DEFAULT_SERVER_IP,
    templates: DEFAULT_TEMPLATES,
    licenseNotifications: [],
    globalLedger: [],
    citizens: {},
  };
  saveServerState(empty);
  return empty;
}

export function resetServerStateToSeed(): SimulatedServerState {
  const seed = createSeedServerState();
  saveServerState(seed);
  return seed;
}

export function loadClientState(): LocalClientState {
  try {
    const raw = localStorage.getItem(CLIENT_STORAGE_KEY);
    if (!raw) return createEmptyClientState();
    return { ...createEmptyClientState(), ...JSON.parse(raw) };
  } catch {
    return createEmptyClientState();
  }
}

export function saveClientState(state: LocalClientState): void {
  try {
    localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function createEmptyClientState(): LocalClientState {
  return {
    passport: null,
    driverLicense: null,
    licenseCooldown: null,
    documents: [],
    availableTemplates: [],
    balance: 0,
    appliedTxIds: [],
    pendingFines: [],
    photoWarningAll: false,
    photoWarningDocs: [],
    isBlocked: false,
    loginRequests: [],
    waitingLoginApproval: null,
    lastSyncedAt: null,
    syncMessage: null,
  };
}

export const MAX_DRIVER_LICENSES = 3;

export function getDriverLicenses(
  entity: { driverLicense?: DriverLicenseData | null; driverLicenses?: DriverLicenseData[] } | null | undefined
): DriverLicenseData[] {
  if (!entity) return [];
  if (Array.isArray(entity.driverLicenses)) {
    return entity.driverLicenses.slice(0, MAX_DRIVER_LICENSES);
  }
  return entity.driverLicense ? [entity.driverLicense] : [];
}

export function reconcileServerState(server: SimulatedServerState): {
  nextServer: SimulatedServerState;
  changed: boolean;
} {
  let changed = false;
  const citizens: Record<number, ServerCitizenRecord> = {};
  for (const rec of Object.values(server.citizens)) {
    if (!rec || !rec.passport || rec.pendingDelete) {
      changed = true;
      continue;
    }
    const licenses = getDriverLicenses(rec);
    const primary = licenses.find((l) => l.status === 'approved') || licenses[0] || null;
    citizens[rec.passport.id] = {
      ...rec,
      driverLicense: primary,
      driverLicenses: licenses,
    };
  }
  const activeIds = new Set(Object.keys(citizens).map(Number));
  const licenseNotifications = server.licenseNotifications.filter((n) =>
    activeIds.has(n.citizenId)
  );
  if (licenseNotifications.length !== server.licenseNotifications.length) changed = true;

  const globalLedger = server.globalLedger.filter((tx) => activeIds.has(tx.citizenId));
  if (globalLedger.length !== server.globalLedger.length) changed = true;

  const nextSuggestedId = findSmallestFreeId(activeIds, MIN_PASSPORT_ID);
  if (nextSuggestedId !== server.nextSuggestedId) changed = true;

  if (!changed) {
    return { nextServer: server, changed: false };
  }
  const nextServer: SimulatedServerState = {
    ...server,
    citizens,
    licenseNotifications,
    globalLedger,
    nextSuggestedId,
  };
  saveServerState(nextServer);
  return { nextServer, changed: true };
}

export function loadClientFromCitizen(
  record: ServerCitizenRecord,
  templates: DocumentTemplate[]
): LocalClientState {
  const licenses = getDriverLicenses(record).map((l) => ({ ...l }));
  const primary = licenses.find((l) => l.status === 'approved') || licenses[0] || null;
  return {
    passport: { ...record.passport },
    driverLicense: primary,
    driverLicenses: licenses,
    licenseCooldown: record.licenseCooldown ? { ...record.licenseCooldown } : null,
    documents: [...record.documents],
    availableTemplates: templates.filter((t) => t.active),
    balance: record.transactions.reduce((s, t) => s + t.amount, 0),
    appliedTxIds: record.transactions.map((t) => t.txId),
    pendingFines: record.pendingFines.filter((f) => !f.paid),
    photoWarningAll: record.photoWarningAll,
    photoWarningDocs: [...record.photoWarningDocs],
    isBlocked: !!record.isBlocked,
    loginRequests: (record.loginRequests || []).filter((r) => r.status === 'pending'),
    waitingLoginApproval: null,
    lastSyncedAt: new Date().toISOString(),
    syncMessage: `Синхронізовано профіль ID ${record.passport.id}`,
  };
}

export function isPasswordTaken(server: SimulatedServerState, password: string): boolean {
  const norm = password.trim();
  if (!norm) return false;
  return Object.values(server.citizens).some(
    (c) => !c.pendingDelete && c.passport.password === norm
  );
}

export function findCitizenByPassword(
  server: SimulatedServerState,
  password: string
): ServerCitizenRecord | null {
  const norm = password.trim();
  if (!norm) return null;
  return (
    Object.values(server.citizens).find(
      (c) => !c.pendingDelete && c.passport.password === norm
    ) || null
  );
}

export function findCitizenByDeviceKey(
  server: SimulatedServerState,
  deviceKey: string
): ServerCitizenRecord | null {
  const dk = deviceKey.trim();
  if (!dk || dk.length < 8) return null;
  return (
    Object.values(server.citizens).find(
      (c) => !c.pendingDelete && Array.isArray(c.deviceKeys) && c.deviceKeys.includes(dk)
    ) || null
  );
}

export function checkDesiredIdAvailability(
  server: SimulatedServerState,
  desiredId: number
): { available: boolean; desiredId: number; nearestFreeId: number } {
  const usedIds = Object.values(server.citizens)
    .filter((c) => !c.pendingDelete)
    .map((c) => c.passport.id);
  const available = !usedIds.includes(desiredId);
  const nearestFreeId = available
    ? desiredId
    : findNearestFreeId(desiredId, usedIds, MIN_PASSPORT_ID);
  return { available, desiredId, nearestFreeId };
}

export function bindDeviceKeyToCitizen(
  server: SimulatedServerState,
  citizenId: number,
  deviceKey: string,
  exclusive = true
): SimulatedServerState {
  const dk = deviceKey.trim();
  if (!dk || dk.length < 8 || !server.citizens[citizenId]) return server;
  const citizens: Record<number, ServerCitizenRecord> = { ...server.citizens };
  if (exclusive) {
    for (const key of Object.keys(citizens)) {
      const id = Number(key);
      if (id === citizenId) continue;
      const other = citizens[id];
      if (other && Array.isArray(other.deviceKeys) && other.deviceKeys.includes(dk)) {
        citizens[id] = {
          ...other,
          deviceKeys: other.deviceKeys.filter((x) => x !== dk),
        };
      }
    }
  }
  const target = citizens[citizenId];
  const prevKeys = Array.isArray(target.deviceKeys) ? target.deviceKeys : [];
  const nextKeys = prevKeys.includes(dk) ? prevKeys : [...prevKeys, dk].slice(-10);
  citizens[citizenId] = { ...target, deviceKeys: nextKeys };
  const nextServer = { ...server, citizens };
  saveServerState(nextServer);
  return nextServer;
}

export interface SyncResult {
  nextServer: SimulatedServerState;
  nextClient: LocalClientState;
  event: 'registered' | 'synced' | 'id_incremented' | 'deleted';
  assignedId?: number;
  message: string;
}

export function syncClientWithServer(
  server: SimulatedServerState,
  client: LocalClientState
): SyncResult {
  if (!client.passport) {
    return {
      nextServer: server,
      nextClient: {
        ...client,
        availableTemplates: server.templates.filter((t) => t.active),
      },
      event: 'synced',
      message: 'Очікування реєстрації паспорта',
    };
  }

  const citizens = { ...server.citizens };
  let requestedId = Math.max(MIN_PASSPORT_ID, Math.floor(client.passport.id || MIN_PASSPORT_ID));
  const secret = client.passport.clientSecret || generateClientSecret();
  const nowIso = new Date().toISOString();

  const existingAtId = citizens[requestedId];

  if (existingAtId && existingAtId.passport.clientSecret === secret) {
    if (existingAtId.pendingDelete) {
      delete citizens[requestedId];
      const nextServer: SimulatedServerState = { ...server, citizens };
      saveServerState(nextServer);
      const wiped = createEmptyClientState();
      saveClientState(wiped);
      return {
        nextServer,
        nextClient: wiped,
        event: 'deleted',
        message: '',
      };
    }

    const updatedRecord: ServerCitizenRecord = {
      ...existingAtId,
      passport: {
        ...client.passport,
        id: requestedId,
        clientSecret: secret,
      },
      documents: client.documents,
      lastSeenAt: nowIso,
    };

    citizens[requestedId] = updatedRecord;
    const serverBalance = updatedRecord.transactions.reduce((acc, t) => acc + t.amount, 0);
    updatedRecord.balance = serverBalance;

    const syncedLicenses = getDriverLicenses(updatedRecord).map((l) => ({ ...l }));
    const nextClient: LocalClientState = {
      passport: { ...updatedRecord.passport },
      driverLicense:
        syncedLicenses.find((l) => l.status === 'approved') || syncedLicenses[0] || null,
      driverLicenses: syncedLicenses,
      licenseCooldown: updatedRecord.licenseCooldown ? { ...updatedRecord.licenseCooldown } : null,
      documents: [...updatedRecord.documents],
      availableTemplates: server.templates.filter((t) => t.active),
      balance: serverBalance,
      appliedTxIds: updatedRecord.transactions.map((t) => t.txId),
      pendingFines: updatedRecord.pendingFines.filter((f) => !f.paid),
      photoWarningAll: updatedRecord.photoWarningAll,
      photoWarningDocs: [...updatedRecord.photoWarningDocs],
      isBlocked: !!updatedRecord.isBlocked,
      loginRequests: (updatedRecord.loginRequests || []).filter((r) => r.status === 'pending'),
      waitingLoginApproval: null,
      lastSyncedAt: nowIso,
      syncMessage: `Синхронізовано з сервером · ID ${requestedId}`,
    };

    const nextServer: SimulatedServerState = { ...server, citizens };
    saveServerState(nextServer);
    saveClientState(nextClient);

    return {
      nextServer,
      nextClient,
      event: 'synced',
      assignedId: requestedId,
      message: `Паспорт ID ${requestedId} звірено з сервером.`,
    };
  }

  const activeUsedIds = Object.values(citizens)
    .filter((c) => !c.pendingDelete && c.passport.clientSecret !== secret)
    .map((c) => c.passport.id);
  const desired =
    Number.isInteger(client.passport.id) && client.passport.id >= MIN_PASSPORT_ID
      ? client.passport.id
      : null;
  const originalRequested = requestedId;
  requestedId =
    desired !== null
      ? findNearestFreeId(desired, activeUsedIds, MIN_PASSPORT_ID)
      : findSmallestFreeId(activeUsedIds, MIN_PASSPORT_ID);
  const collided = desired !== null && requestedId !== originalRequested;

  const txInit: LedgerTransaction = {
    txId: generateTxId('init'),
    citizenId: requestedId,
    type: 'initial_bonus',
    amount: INITIAL_CREATION_BONUS,
    label: 'Створення паспорта',
    createdAt: nowIso,
  };

  const newPassport: PassportData = {
    ...client.passport,
    id: requestedId,
    clientSecret: secret,
  };

  const newRecord: ServerCitizenRecord = {
    passport: newPassport,
    driverLicense: null,
    driverLicenses: [],
    licenseCooldown: null,
    documents: client.documents,
    balance: INITIAL_CREATION_BONUS,
    transactions: [txInit],
    pendingFines: [],
    photoWarningAll: false,
    photoWarningDocs: [],
    pendingDelete: false,
    isBlocked: false,
    loginRequests: [],
    lastSeenAt: nowIso,
  };

  citizens[requestedId] = newRecord;

  const nextUsedIds = Object.values(citizens)
    .filter((c) => !c.pendingDelete)
    .map((c) => c.passport.id);

  const nextServer: SimulatedServerState = {
    ...server,
    nextSuggestedId: findSmallestFreeId(nextUsedIds, MIN_PASSPORT_ID),
    citizens,
    globalLedger: [txInit, ...server.globalLedger],
  };

  const nextClient: LocalClientState = {
    passport: newPassport,
    driverLicense: null,
    driverLicenses: [],
    licenseCooldown: null,
    documents: [...client.documents],
    availableTemplates: server.templates.filter((t) => t.active),
    balance: INITIAL_CREATION_BONUS,
    appliedTxIds: [txInit.txId],
    pendingFines: [],
    photoWarningAll: false,
    photoWarningDocs: [],
    isBlocked: false,
    loginRequests: [],
    waitingLoginApproval: null,
    lastSyncedAt: nowIso,
    syncMessage: collided
      ? `ID був зайнятий — змінено на ${requestedId} (+${INITIAL_CREATION_BONUS}$)`
      : `Зареєстровано паспорт ID ${requestedId} (+${INITIAL_CREATION_BONUS}$)`,
  };

  saveServerState(nextServer);
  saveClientState(nextClient);

  return {
    nextServer,
    nextClient,
    event: collided ? 'id_incremented' : 'registered',
    assignedId: requestedId,
    message: nextClient.syncMessage || 'Синхронізовано',
  };
}

/** Submit a Driver License request to server (up to 3 unique vehicle types per passport) */
export function requestDriverLicense(
  server: SimulatedServerState,
  citizenId: number,
  vehicleType: VehicleType,
  holderName: string
): { ok: boolean; error?: string; nextServer: SimulatedServerState } {
  const rec = server.citizens[citizenId];
  if (!rec) return { ok: false, error: 'Паспорт не знайдено.', nextServer: server };

  // Check active cooldown
  if (rec.licenseCooldown) {
    const untilMs = new Date(rec.licenseCooldown.blockedUntil).getTime();
    if (Date.now() < untilMs) {
      return {
        ok: false,
        error: 'Створення водійських прав тимчасово заблоковано.',
        nextServer: server,
      };
    }
  }

  const existing = getDriverLicenses(rec);
  if (existing.some((l) => l.status === 'pending')) {
    return {
      ok: false,
      error: 'Попередній запит на водійські права ще очікує відповіді адміністратора.',
      nextServer: server,
    };
  }
  if (existing.length >= MAX_DRIVER_LICENSES) {
    return {
      ok: false,
      error: 'На одному паспорті може бути максимум 3 водійських прав.',
      nextServer: server,
    };
  }
  if (existing.some((l) => l.vehicleType === vehicleType)) {
    return {
      ok: false,
      error: 'Цей тип транспорту вже додано або очікує підтвердження.',
      nextServer: server,
    };
  }

  const vOpt = getVehicleOption(vehicleType);
  const nowIso = new Date().toISOString();
  const licenseId = `1/${server.nextLicenseSeq}`;

  const pendingLicense: DriverLicenseData = {
    licenseId,
    vehicleType,
    vehicleLabel: vOpt.label,
    holderName: holderName.trim() || `${rec.passport.firstName} ${rec.passport.lastName}`.trim(),
    status: 'pending',
    requestedAt: nowIso,
  };

  const nextLicenses = [...existing, pendingLicense];

  const notif: LicenseNotification = {
    notifId: generateTxId('dln'),
    citizenId,
    vehicleType,
    vehicleLabel: vOpt.label,
    holderName: pendingLicense.holderName,
    createdAt: nowIso,
    status: 'pending',
  };

  const nextServer: SimulatedServerState = {
    ...server,
    nextLicenseSeq: server.nextLicenseSeq + 1,
    licenseNotifications: [
      notif,
      ...server.licenseNotifications.filter(
        (n) =>
          !(
            n.citizenId === citizenId &&
            n.vehicleType === vehicleType &&
            n.status === 'pending'
          )
      ),
    ],
    citizens: {
      ...server.citizens,
      [citizenId]: {
        ...rec,
        driverLicense:
          nextLicenses.find((l) => l.status === 'approved') || pendingLicense,
        driverLicenses: nextLicenses,
      },
    },
  };
  saveServerState(nextServer);
  return { ok: true, nextServer };
}

/** Admin approves or rejects a pending Driver License notification independently */
export function resolveLicenseNotification(
  server: SimulatedServerState,
  notifId: string,
  approve: boolean
): SimulatedServerState {
  const notif = server.licenseNotifications.find((n) => n.notifId === notifId);
  if (!notif) return server;

  const rec = server.citizens[notif.citizenId];
  const nowIso = new Date().toISOString();
  const nextNotifs = server.licenseNotifications.map((n) =>
    n.notifId === notifId ? { ...n, status: approve ? 'approved' : 'rejected' } : n
  ) as LicenseNotification[];

  if (!rec) {
    const nextServer = { ...server, licenseNotifications: nextNotifs };
    saveServerState(nextServer);
    return nextServer;
  }

  const existing = getDriverLicenses(rec);
  let nextCitizen: ServerCitizenRecord;

  if (approve) {
    const idx = existing.findIndex(
      (l) => l.vehicleType === notif.vehicleType && l.status === 'pending'
    );
    const nextLicenses = [...existing];
    if (idx >= 0) {
      nextLicenses[idx] = {
        ...nextLicenses[idx],
        status: 'approved',
        approvedAt: nowIso,
      };
    } else if (!existing.some((l) => l.vehicleType === notif.vehicleType) && existing.length < MAX_DRIVER_LICENSES) {
      nextLicenses.push({
        licenseId: `1/${server.nextLicenseSeq}`,
        vehicleType: notif.vehicleType,
        vehicleLabel: notif.vehicleLabel,
        holderName: notif.holderName,
        status: 'approved',
        requestedAt: notif.createdAt,
        approvedAt: nowIso,
      });
    }
    nextCitizen = {
      ...rec,
      driverLicense: nextLicenses.find((l) => l.status === 'approved') || nextLicenses[0] || null,
      driverLicenses: nextLicenses,
      licenseCooldown: null,
    };
  } else {
    // Remove only the rejected pending request; preserve already approved licenses!
    const nextLicenses = existing.filter(
      (l) => !(l.vehicleType === notif.vehicleType && l.status === 'pending')
    );
    // Rejection => 10-minute cooldown
    const prevCount = rec.licenseCooldown?.rejectCount || 0;
    const nextCount = prevCount + 1;
    const blockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    nextCitizen = {
      ...rec,
      driverLicense: nextLicenses.find((l) => l.status === 'approved') || nextLicenses[0] || null,
      driverLicenses: nextLicenses,
      licenseCooldown: {
        blockedUntil,
        rejectCount: nextCount,
      },
    };
  }

  const nextServer: SimulatedServerState = {
    ...server,
    licenseNotifications: nextNotifs,
    citizens: {
      ...server.citizens,
      [notif.citizenId]: nextCitizen,
    },
  };
  saveServerState(nextServer);
  return nextServer;
}

/** Toggle account blocked/unblocked state */
export function toggleCitizenBlock(
  server: SimulatedServerState,
  citizenId: number,
  blocked: boolean
): SimulatedServerState {
  const rec = server.citizens[citizenId];
  if (!rec) return server;
  const nextServer: SimulatedServerState = {
    ...server,
    citizens: {
      ...server.citizens,
      [citizenId]: { ...rec, isBlocked: blocked },
    },
  };
  saveServerState(nextServer);
  return nextServer;
}

/** Cross-device login request via password */
export function createLoginApprovalRequest(
  server: SimulatedServerState,
  citizenId: number,
  deviceLabel = 'Новий пристрій'
): { requestId: string; nextServer: SimulatedServerState } {
  const rec = server.citizens[citizenId];
  const reqId = generateTxId('login');
  if (!rec) return { requestId: reqId, nextServer: server };

  const nextServer: SimulatedServerState = {
    ...server,
    citizens: {
      ...server.citizens,
      [citizenId]: {
        ...rec,
        loginRequests: [
          ...(rec.loginRequests || []).filter((r) => r.status === 'pending'),
          {
            requestId: reqId,
            deviceLabel,
            requestedAt: new Date().toISOString(),
            status: 'pending',
          },
        ],
      },
    },
  };
  saveServerState(nextServer);
  return { requestId: reqId, nextServer };
}

export function resolveLoginApprovalRequest(
  server: SimulatedServerState,
  citizenId: number,
  requestId: string,
  approve: boolean
): SimulatedServerState {
  const rec = server.citizens[citizenId];
  if (!rec) return server;
  const nextReqs = (rec.loginRequests || []).map((r) =>
    r.requestId === requestId ? { ...r, status: approve ? 'approved' : 'rejected' } : r
  ) as ServerCitizenRecord['loginRequests'];

  const nextServer: SimulatedServerState = {
    ...server,
    citizens: {
      ...server.citizens,
      [citizenId]: { ...rec, loginRequests: nextReqs },
    },
  };
  saveServerState(nextServer);
  return nextServer;
}

export function applyServerSalary(
  server: SimulatedServerState,
  citizenIds: number[],
  amount: number,
  label = 'Зарплата'
): SimulatedServerState {
  if (!Number.isFinite(amount) || amount <= 0) return server;
  const citizens = { ...server.citizens };
  const addedTxs: LedgerTransaction[] = [];
  const nowIso = new Date().toISOString();

  for (const id of citizenIds) {
    const rec = citizens[id];
    if (!rec || rec.pendingDelete) continue;
    const tx: LedgerTransaction = {
      txId: generateTxId('sal'),
      citizenId: id,
      type: 'salary',
      amount: Math.round(amount),
      label,
      createdAt: nowIso,
    };
    const nextTxs = [...rec.transactions, tx];
    citizens[id] = {
      ...rec,
      transactions: nextTxs,
      balance: nextTxs.reduce((s, t) => s + t.amount, 0),
    };
    addedTxs.push(tx);
  }

  const nextServer: SimulatedServerState = {
    ...server,
    citizens,
    globalLedger: [...addedTxs, ...server.globalLedger],
  };
  saveServerState(nextServer);
  return nextServer;
}

export function applyServerFine(
  server: SimulatedServerState,
  citizenIds: number[],
  amount: number,
  reason = 'Штраф'
): SimulatedServerState {
  if (!Number.isFinite(amount) || amount <= 0) return server;
  const citizens = { ...server.citizens };
  const nowIso = new Date().toISOString();

  for (const id of citizenIds) {
    const rec = citizens[id];
    if (!rec || rec.pendingDelete) continue;
    const fine: FineRecord = {
      fineId: generateTxId('fine'),
      citizenId: id,
      amount: Math.round(amount),
      reason,
      createdAt: nowIso,
      paid: false,
    };
    citizens[id] = {
      ...rec,
      pendingFines: [...rec.pendingFines, fine],
    };
  }

  const nextServer: SimulatedServerState = { ...server, citizens };
  saveServerState(nextServer);
  return nextServer;
}

export function payServerFine(
  server: SimulatedServerState,
  citizenId: number,
  fineId: string
): { ok: boolean; error?: string; nextServer: SimulatedServerState } {
  const rec = server.citizens[citizenId];
  if (!rec) return { ok: false, error: 'Паспорт не знайдено на сервері.', nextServer: server };

  const fine = rec.pendingFines.find((f) => f.fineId === fineId && !f.paid);
  if (!fine) return { ok: false, error: 'Штраф вже сплачено.', nextServer: server };

  const currentBalance = rec.transactions.reduce((s, t) => s + t.amount, 0);
  if (currentBalance < fine.amount) {
    return {
      ok: false,
      error: `Недостатньо коштів: потрібно ${fine.amount} $, у вас ${currentBalance} $.`,
      nextServer: server,
    };
  }

  const tx: LedgerTransaction = {
    txId: generateTxId('fpay'),
    citizenId,
    type: 'fine_paid',
    amount: -fine.amount,
    label: `Оплата штрафу (${fine.reason})`,
    createdAt: new Date().toISOString(),
  };

  const nextTxs = [...rec.transactions, tx];
  const nextFines = rec.pendingFines.map((f) =>
    f.fineId === fineId ? { ...f, paid: true, paidTxId: tx.txId } : f
  );

  const nextServer: SimulatedServerState = {
    ...server,
    citizens: {
      ...server.citizens,
      [citizenId]: {
        ...rec,
        transactions: nextTxs,
        balance: nextTxs.reduce((s, t) => s + t.amount, 0),
        pendingFines: nextFines,
      },
    },
    globalLedger: [tx, ...server.globalLedger],
  };

  saveServerState(nextServer);
  return { ok: true, nextServer };
}

export function setPhotoWarning(
  server: SimulatedServerState,
  citizenIds: number[],
  warningAll: boolean,
  docTemplateId?: string
): SimulatedServerState {
  const citizens = { ...server.citizens };
  for (const id of citizenIds) {
    const rec = citizens[id];
    if (!rec) continue;
    if (docTemplateId) {
      const set = new Set(rec.photoWarningDocs);
      set.add(docTemplateId);
      citizens[id] = { ...rec, photoWarningDocs: Array.from(set) };
    } else {
      citizens[id] = { ...rec, photoWarningAll: warningAll };
    }
  }
  const nextServer = { ...server, citizens };
  saveServerState(nextServer);
  return nextServer;
}

export function clearCitizenPhotoWarning(
  server: SimulatedServerState,
  citizenId: number,
  docTemplateId?: string
): SimulatedServerState {
  const rec = server.citizens[citizenId];
  if (!rec) return server;
  const nextRec: ServerCitizenRecord = docTemplateId
    ? { ...rec, photoWarningDocs: rec.photoWarningDocs.filter((d) => d !== docTemplateId) }
    : { ...rec, photoWarningAll: false };

  const nextServer: SimulatedServerState = {
    ...server,
    citizens: { ...server.citizens, [citizenId]: nextRec },
  };
  saveServerState(nextServer);
  return nextServer;
}

export function markCitizenForDelete(
  server: SimulatedServerState,
  citizenIds: number[]
): SimulatedServerState {
  const citizens = { ...server.citizens };
  for (const id of citizenIds) {
    const rec = citizens[id];
    if (!rec) continue;
    citizens[id] = { ...rec, pendingDelete: true };
  }
  const nextServer = { ...server, citizens };
  saveServerState(nextServer);
  return nextServer;
}

export function hardDeleteCitizen(
  server: SimulatedServerState,
  citizenIds: number[]
): SimulatedServerState {
  const removeSet = new Set(citizenIds);
  const citizens = { ...server.citizens };
  for (const id of citizenIds) {
    delete citizens[id];
  }
  const licenseNotifications = server.licenseNotifications.filter(
    (n) => !removeSet.has(n.citizenId)
  );
  const globalLedger = server.globalLedger.filter(
    (tx) => !removeSet.has(tx.citizenId)
  );
  const nextUsedIds = Object.values(citizens)
    .filter((c) => !c.pendingDelete)
    .map((c) => c.passport.id);
  const nextServer: SimulatedServerState = {
    ...server,
    citizens,
    licenseNotifications,
    globalLedger,
    nextSuggestedId: findSmallestFreeId(nextUsedIds, MIN_PASSPORT_ID),
  };
  saveServerState(nextServer);
  return nextServer;
}

export { type IssuedDocument };
