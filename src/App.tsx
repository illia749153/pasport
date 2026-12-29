import { useCallback, useEffect, useState } from 'react';
import {
  BirthMode,
  DocumentTemplate,
  IssuedDocument,
  LocalClientState,
  SimulatedServerState,
  VehicleType,
  WorkspaceTab,
} from './types/passport';
import {
  applyServerFine,
  applyServerSalary,
  bindDeviceKeyToCitizen,
  checkDesiredIdAvailability,
  clearCitizenPhotoWarning,
  createEmptyClientState,
  findCitizenByDeviceKey,
  findCitizenByPassword,
  hardDeleteCitizen,
  isPasswordTaken,
  loadClientFromCitizen,
  loadClientState,
  loadServerState,
  markCitizenForDelete,
  payServerFine,
  reconcileServerState,
  requestDriverLicense,
  resetServerStateToEmpty,
  resetServerStateToSeed,
  resolveLicenseNotification,
  resolveLoginApprovalRequest,
  saveClientState,
  saveServerState,
  setPhotoWarning,
  syncClientWithServer,
  toggleCitizenBlock,
} from './utils/mockServerStore';

const DEVICE_KEY_STORAGE = 'passport_device_key_v1';

function getOrCreateAppDeviceKey(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY_STORAGE);
    if (existing && existing.length >= 16) return existing;
    const match = document.cookie.match(/(?:^|;\s*)pp_dk=([^;]+)/);
    if (match && match[1] && match[1].length >= 16) {
      localStorage.setItem(DEVICE_KEY_STORAGE, match[1]);
      return match[1];
    }
    const fresh = `dk_${generateClientSecret()}_${Date.now().toString(16)}`;
    localStorage.setItem(DEVICE_KEY_STORAGE, fresh);
    document.cookie = `pp_dk=${fresh}; max-age=315360000; path=/; SameSite=Lax`;
    return fresh;
  } catch {
    return `dk_${generateClientSecret()}`;
  }
}
import { MIN_PASSPORT_ID, generateClientSecret } from './utils/passportMath';
import {
  downloadTextFile,
  generatePassportHtml,
  generatePythonServer,
  generateReadmeTxt,
} from './utils/codeGenerators';
import { CitizenClientView } from './components/CitizenClientView';
import { AdminPanelView } from './components/AdminPanelView';
import { TemplatesManagerView } from './components/TemplatesManagerView';
import { CodeExportView } from './components/CodeExportView';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warn' | 'error';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('client');
  const [server, setServer] = useState<SimulatedServerState>(() => loadServerState());
  const [client, setClient] = useState<LocalClientState>(() => {
    const existing = loadClientState();
    if (existing.passport) return existing;
    const srv = loadServerState();
    const matchedByDevice = findCitizenByDeviceKey(srv, getOrCreateAppDeviceKey());
    if (matchedByDevice) {
      const hydrated = loadClientFromCitizen(matchedByDevice, srv.templates);
      saveClientState(hydrated);
      return hydrated;
    }
    const firstCitizen = srv.citizens[11];
    if (firstCitizen) {
      const hydrated = loadClientFromCitizen(firstCitizen, srv.templates);
      saveClientState(hydrated);
      return hydrated;
    }
    return createEmptyClientState();
  });

  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [simulatedYearOffset, setSimulatedYearOffset] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = Date.now();
      setToast({ id, text, tone });
      setTimeout(() => {
        setToast((cur) => (cur && cur.id === id ? null : cur));
      }, 3600);
    },
    []
  );

  // Sync client on initial mount when online & periodically reconcile orphaned server data
  useEffect(() => {
    setServer((prev) => reconcileServerState(prev).nextServer);
    if (!isOfflineSimulated && client.passport) {
      const res = syncClientWithServer(server, client);
      setServer(res.nextServer);
      setClient(res.nextClient);
    }
    const timer = window.setInterval(() => {
      setServer((prev) => reconcileServerState(prev).nextServer);
    }, 30000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Block text selection, copying, cutting, and context menu globally
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    const preventSelect = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
    };
    const preventCopyShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a'].includes(e.key.toLowerCase())) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          if (e.key.toLowerCase() !== 'a') e.preventDefault();
          return;
        }
        e.preventDefault();
      }
    };
    document.addEventListener('copy', prevent);
    document.addEventListener('cut', prevent);
    document.addEventListener('selectstart', preventSelect);
    document.addEventListener('dragstart', prevent);
    document.addEventListener('contextmenu', prevent);
    document.addEventListener('keydown', preventCopyShortcut);
    return () => {
      document.removeEventListener('copy', prevent);
      document.removeEventListener('cut', prevent);
      document.removeEventListener('selectstart', preventSelect);
      document.removeEventListener('dragstart', prevent);
      document.removeEventListener('contextmenu', prevent);
      document.removeEventListener('keydown', preventCopyShortcut);
    };
  }, []);

  const citizensList = Object.values(server.citizens).sort(
    (a, b) => a.passport.id - b.passport.id
  );
  const pendingLicenseCount = (server.licenseNotifications || []).filter(
    (n) => n.status === 'pending'
  ).length;

  const pushInstantToClientIfMatch = (nextServer: SimulatedServerState, citizenIds: number[]) => {
    if (isOfflineSimulated || !client.passport) return;
    if (!citizenIds.includes(client.passport.id)) return;
    const rec = nextServer.citizens[client.passport.id];
    if (rec && !rec.pendingDelete) {
      const synced = loadClientFromCitizen(rec, nextServer.templates);
      saveClientState(synced);
      setClient(synced);
    }
  };

  const handleSyncNow = () => {
    if (isOfflineSimulated) {
      notify('Немає звʼязку з Wi-Fi.', 'warn');
      return;
    }
    const res = syncClientWithServer(server, client);
    setServer(res.nextServer);
    setClient(res.nextClient);
    if (res.event === 'deleted') {
      // Видалений паспорт зникає повністю без повідомлень
      return;
    } else if (res.event === 'id_incremented') {
      notify(res.message, 'warn');
    } else {
      notify(res.message, 'success');
    }
  };

  const handleCompleteOnboarding = (draft: {
    firstName: string;
    lastName: string;
    password: string;
    birthMode: BirthMode;
    birthDate: string;
    birthRaw: string;
    baseAge: number | null;
    photoDataUrl: string;
    requestedId?: number;
    clientSecret: string;
  }): { ok: boolean; error?: string } => {
    if (isPasswordTaken(server, draft.password)) {
      return {
        ok: false,
        error: 'Цей пароль вже зайнятий. Введіть інший пароль.',
      };
    }

    const newClient: LocalClientState = {
      passport: {
        id:
          draft.requestedId && draft.requestedId >= MIN_PASSPORT_ID
            ? draft.requestedId
            : MIN_PASSPORT_ID,
        clientSecret: draft.clientSecret,
        password: draft.password,
        firstName: draft.firstName,
        lastName: draft.lastName,
        birthMode: draft.birthMode,
        birthDate: draft.birthDate,
        birthRaw: draft.birthRaw,
        baseAge: draft.baseAge,
        createdYear: new Date().getFullYear(),
        createdAt: new Date().toISOString(),
        photoDataUrl: draft.photoDataUrl,
      },
      driverLicense: null,
      licenseCooldown: null,
      documents: [],
      availableTemplates: server.templates.filter((t) => t.active),
      balance: 30,
      appliedTxIds: [],
      pendingFines: [],
      photoWarningAll: false,
      photoWarningDocs: [],
      isBlocked: false,
      loginRequests: [],
      waitingLoginApproval: null,
      lastSyncedAt: null,
      syncMessage: 'Створено локально.',
    };

    if (isOfflineSimulated) {
      saveClientState(newClient);
      setClient(newClient);
      notify('Паспорт створено офлайн (+30 $).', 'warn');
      return { ok: true };
    }

    const res = syncClientWithServer(server, newClient);
    const dk = getOrCreateAppDeviceKey();
    const boundServer = res.assignedId
      ? bindDeviceKeyToCitizen(res.nextServer, res.assignedId, dk, true)
      : res.nextServer;
    setServer(boundServer);
    setClient(res.nextClient);
    notify(res.message, res.event === 'id_incremented' ? 'warn' : 'success');
    return { ok: true };
  };

  const handleRequestLoginByPassword = (password: string): { ok: boolean; error?: string } => {
    const match = findCitizenByPassword(server, password);
    if (!match) {
      return { ok: false, error: 'Паспорта з таким паролем не знайдено.' };
    }
    const boundServer = bindDeviceKeyToCitizen(server, match.passport.id, getOrCreateAppDeviceKey(), true);
    setServer(boundServer);
    const synced = loadClientFromCitizen(boundServer.citizens[match.passport.id] || match, boundServer.templates);
    saveClientState(synced);
    setClient(synced);
    notify(`Вхід виконано! Акаунт ID ${match.passport.id}.`, 'success');
    return { ok: true };
  };

  const handleSimulateApproveWaitingLogin = () => {
    if (!client.waitingLoginApproval) return;
    const { citizenId, requestId } = client.waitingLoginApproval;
    const nextServer = resolveLoginApprovalRequest(server, citizenId, requestId, true);
    setServer(nextServer);
    const rec = nextServer.citizens[citizenId];
    if (rec) {
      const synced = loadClientFromCitizen(rec, nextServer.templates);
      saveClientState(synced);
      setClient(synced);
      notify(`Вхід підтверджено! Акаунт ID ${citizenId} синхронізовано.`, 'success');
    }
  };

  const handleResolveLoginRequest = (requestId: string, approve: boolean) => {
    if (!client.passport) return;
    const nextServer = resolveLoginApprovalRequest(
      server,
      client.passport.id,
      requestId,
      approve
    );
    setServer(nextServer);
    pushInstantToClientIfMatch(nextServer, [client.passport.id]);
    notify(
      approve ? 'Вхід з іншого пристрою дозволено.' : 'Запит входу відхилено.',
      approve ? 'success' : 'warn'
    );
  };

  const handleRequestDriverLicense = (vehicleType: VehicleType, holderName: string) => {
    if (!client.passport) return;
    if (isOfflineSimulated) {
      notify('Немає звʼязку з Wi-Fi — запит не надіслано.', 'warn');
      return;
    }
    const res = requestDriverLicense(server, client.passport.id, vehicleType, holderName);
    if (!res.ok) {
      notify(res.error || 'Помилка запиту.', 'error');
      return;
    }
    setServer(res.nextServer);
    pushInstantToClientIfMatch(res.nextServer, [client.passport.id]);
    notify('Запит на водійські права надіслано. Очікуйте підтвердження адміністратора.', 'info');
  };

  const handleAdminResolveLicenseNotif = (notifId: string, approve: boolean) => {
    const notif = server.licenseNotifications.find((n) => n.notifId === notifId);
    const nextServer = resolveLicenseNotification(server, notifId, approve);
    setServer(nextServer);
    if (notif) {
      pushInstantToClientIfMatch(nextServer, [notif.citizenId]);
    }
    notify(
      approve
        ? 'Водійські права підтверджено та додано до паспорта!'
        : 'Заявку відхилено. Встановлено блокування на 10 хвилин.',
      approve ? 'success' : 'warn'
    );
  };

  const handleAdminToggleBlock = (id: number, blocked: boolean) => {
    const nextServer = toggleCitizenBlock(server, id, blocked);
    setServer(nextServer);
    pushInstantToClientIfMatch(nextServer, [id]);
    notify(
      blocked
        ? `Паспорт ID ${id} заблоковано.`
        : `Паспорт ID ${id} розблоковано.`,
      blocked ? 'error' : 'success'
    );
  };

  const handlePayFine = (fineId: string) => {
    if (!client.passport) return;
    if (isOfflineSimulated) {
      notify('Немає звʼязку з сервером.', 'warn');
      return;
    }
    const res = payServerFine(server, client.passport.id, fineId);
    if (!res.ok) {
      notify(res.error || 'Недостатньо коштів.', 'error');
      return;
    }
    setServer(res.nextServer);
    pushInstantToClientIfMatch(res.nextServer, [client.passport.id]);
    notify('Штраф сплачено.', 'success');
  };

  const handleReplacePhoto = (newDataUrl: string, target: '__ALL__' | string) => {
    if (!client.passport) return;
    const updatedDocs =
      target === '__ALL__'
        ? client.documents.map((d) => ({ ...d, photoDataUrl: newDataUrl }))
        : client.documents.map((d) =>
            d.templateId === target ? { ...d, photoDataUrl: newDataUrl } : d
          );

    const updatedClient: LocalClientState = {
      ...client,
      passport:
        target === '__ALL__'
          ? { ...client.passport, photoDataUrl: newDataUrl }
          : client.passport,
      documents: updatedDocs,
      photoWarningAll: target === '__ALL__' ? false : client.photoWarningAll,
      photoWarningDocs:
        target === '__ALL__'
          ? client.photoWarningDocs
          : client.photoWarningDocs.filter((x) => x !== target),
    };

    saveClientState(updatedClient);
    setClient(updatedClient);

    if (!isOfflineSimulated) {
      const clearedServer = clearCitizenPhotoWarning(
        server,
        client.passport.id,
        target === '__ALL__' ? undefined : target
      );
      const syncRes = syncClientWithServer(clearedServer, updatedClient);
      setServer(syncRes.nextServer);
      setClient(syncRes.nextClient);
      notify('Фото оновлено.', 'success');
    } else {
      notify('Фото оновлено локально.', 'warn');
    }
  };

  const handleSaveDocument = (doc: IssuedDocument) => {
    if (!client.passport) return;
    const nextDocs = [
      ...client.documents.filter((d) => d.templateId !== doc.templateId),
      doc,
    ];
    const nextClient: LocalClientState = { ...client, documents: nextDocs };
    saveClientState(nextClient);
    setClient(nextClient);

    if (!isOfflineSimulated) {
      const syncRes = syncClientWithServer(server, nextClient);
      setServer(syncRes.nextServer);
      setClient(syncRes.nextClient);
    }
    notify(`Документ «${doc.title}» збережено.`, 'success');
  };

  const handleSwitchToCitizen = (citizenId: number) => {
    const rec = server.citizens[citizenId];
    if (!rec) return;
    const nextClient = loadClientFromCitizen(rec, server.templates);
    saveClientState(nextClient);
    setClient(nextClient);
    notify(`Завантажено ${rec.passport.firstName} (ID ${citizenId})`, 'info');
  };

  const handleStartFreshClient = () => {
    const empty = createEmptyClientState();
    saveClientState(empty);
    setClient(empty);
  };

  const handleSimulateCollision = () => {
    if (!client.passport) return;
    const testClient: LocalClientState = {
      ...client,
      passport: {
        ...client.passport,
        id: MIN_PASSPORT_ID,
        clientSecret: generateClientSecret(),
        password: `${client.passport.password}_${Math.floor(Math.random() * 99)}`,
      },
      documents: [],
      appliedTxIds: [],
    };
    const res = syncClientWithServer(server, testClient);
    setServer(res.nextServer);
    setClient(res.nextClient);
    notify(res.message, 'warn');
  };

  const handleToggleOffline = () => {
    const nextOffline = !isOfflineSimulated;
    setIsOfflineSimulated(nextOffline);
    if (!nextOffline && client.passport) {
      const res = syncClientWithServer(server, client);
      setServer(res.nextServer);
      setClient(res.nextClient);
      notify(`Звʼязок відновлено. ${res.message}`, 'success');
    } else if (nextOffline) {
      notify('Імітація відсутності Wi-Fi увімкнена.', 'warn');
    }
  };

  const handleAdminSalary = (ids: number[], amount: number) => {
    const nextServer = applyServerSalary(server, ids, amount, 'Зарплата');
    setServer(nextServer);
    pushInstantToClientIfMatch(nextServer, ids);
    notify(`Зарплата +${amount} $ надіслана (${ids.length}).`, 'success');
  };

  const handleAdminFine = (ids: number[], amount: number, reason: string) => {
    const nextServer = applyServerFine(server, ids, amount, reason);
    setServer(nextServer);
    pushInstantToClientIfMatch(nextServer, ids);
    notify(`Штраф ${amount} $ надіслано (${ids.length}).`, 'warn');
  };

  const handleAdminPhotoWarning = (ids: number[], docTemplateId?: string) => {
    const nextServer = setPhotoWarning(server, ids, true, docTemplateId);
    setServer(nextServer);
    pushInstantToClientIfMatch(nextServer, ids);
    notify(`Попередження про зміну фото надіслано (${ids.length}).`, 'warn');
  };

  const handleAdminDelete = (ids: number[], hard: boolean) => {
    const nextServer = hard
      ? hardDeleteCitizen(server, ids)
      : markCitizenForDelete(server, ids);
    setServer(nextServer);

    if (client.passport && ids.includes(client.passport.id)) {
      if (hard || !isOfflineSimulated) {
        const wiped = createEmptyClientState();
        saveClientState(wiped);
        setClient(wiped);
      }
    }
    notify(
      hard
        ? `Видалено ${ids.length} запис(ів) із сервера.`
        : `Команда видалення поставлена (${ids.length}).`,
      'error'
    );
  };

  const handleToggleTemplate = (id: string) => {
    const nextTpls = server.templates.map((t) =>
      t.id === id ? { ...t, active: !t.active } : t
    );
    const nextServer = { ...server, templates: nextTpls };
    saveServerState(nextServer);
    setServer(nextServer);
    if (!isOfflineSimulated) {
      const nextClient = { ...client, availableTemplates: nextTpls.filter((t) => t.active) };
      saveClientState(nextClient);
      setClient(nextClient);
    }
  };

  const handleAddTemplate = (tpl: DocumentTemplate) => {
    const nextTpls = [...server.templates, tpl];
    const nextServer = { ...server, templates: nextTpls };
    saveServerState(nextServer);
    setServer(nextServer);
    if (!isOfflineSimulated) {
      const nextClient = { ...client, availableTemplates: nextTpls.filter((t) => t.active) };
      saveClientState(nextClient);
      setClient(nextClient);
    }
    notify(`Документ «${tpl.title}» надіслано.`, 'success');
  };

  const handleDeleteTemplate = (id: string) => {
    const nextTpls = server.templates.filter((t) => t.id !== id);
    const nextServer = { ...server, templates: nextTpls };
    saveServerState(nextServer);
    setServer(nextServer);
    if (!isOfflineSimulated) {
      const nextClient = { ...client, availableTemplates: nextTpls.filter((t) => t.active) };
      saveClientState(nextClient);
      setClient(nextClient);
    }
  };

  const handleChangeServerIp = (nextIp: string) => {
    const nextServer = { ...server, serverIp: nextIp };
    saveServerState(nextServer);
    setServer(nextServer);
  };

  const handleQuickDownloadFiles = () => {
    const cleanPort = (() => {
      const parts = server.serverIp.split(':');
      const p = Number(parts[1]);
      return Number.isInteger(p) && p > 0 ? p : 8006;
    })();
    downloadTextFile('passport.html', generatePassportHtml(server.serverIp), 'text/html;charset=utf-8');
    setTimeout(
      () => downloadTextFile('server.py', generatePythonServer(cleanPort), 'text/x-python;charset=utf-8'),
      200
    );
    setTimeout(
      () => downloadTextFile('README.txt', generateReadmeTxt(server.serverIp), 'text/plain;charset=utf-8'),
      400
    );
    notify('Завантажено passport.html, server.py та README.txt', 'success');
  };

  const navItems: { id: WorkspaceTab; label: string; count?: number }[] = [
    { id: 'client', label: 'Клієнт' },
    { id: 'admin', label: 'Адмін-панель', count: pendingLicenseCount },
    { id: 'templates', label: 'Шаблони' },
    { id: 'code', label: 'Код файлів' },
  ];

  return (
    <div className="min-h-screen bg-[#0A0D12] text-[#E6EDF5]">
      <header className="sticky top-0 z-30 bg-[#0A0D12]/90 backdrop-blur-md border-b border-[#242E3D]">
        <div className="max-w-[1280px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('client')}
            className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Паспортний Сервер
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-white border-[#1DE9B6]'
                      : 'text-[#8FA0B8] border-transparent hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count ? (
                    <span className="text-[11px] font-mono font-bold text-[#0A0D12] bg-[#1DE9B6] px-1.5 rounded tabular-nums">
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickDownloadFiles}
              className="px-4 py-2 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Завантажити файли
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-5 py-8">
        {activeTab === 'client' && (
          <CitizenClientView
            client={client}
            citizensList={citizensList}
            serverIp={server.serverIp}
            isOfflineSimulated={isOfflineSimulated}
            onToggleOffline={handleToggleOffline}
            simulatedYearOffset={simulatedYearOffset}
            onChangeYearOffset={setSimulatedYearOffset}
            onCompleteOnboarding={handleCompleteOnboarding}
            onRequestLoginByPassword={handleRequestLoginByPassword}
            onCheckDesiredId={(id) => checkDesiredIdAvailability(server, id)}
            onResolveLoginRequest={handleResolveLoginRequest}
            onSimulateApproveWaitingLogin={handleSimulateApproveWaitingLogin}
            onRequestDriverLicense={handleRequestDriverLicense}
            onSyncNow={handleSyncNow}
            onPayFine={handlePayFine}
            onReplacePhoto={handleReplacePhoto}
            onSaveDocument={handleSaveDocument}
            onSwitchToCitizen={handleSwitchToCitizen}
            onStartFreshClient={handleStartFreshClient}
            onSimulateCollision={handleSimulateCollision}
            notify={notify}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanelView
            citizens={citizensList}
            templates={server.templates}
            licenseNotifications={server.licenseNotifications || []}
            serverIp={server.serverIp}
            onSalary={handleAdminSalary}
            onFine={handleAdminFine}
            onPhotoWarning={handleAdminPhotoWarning}
            onToggleBlock={handleAdminToggleBlock}
            onResolveLicenseNotif={handleAdminResolveLicenseNotif}
            onDelete={handleAdminDelete}
            onInspectInClient={(id) => {
              handleSwitchToCitizen(id);
              setActiveTab('client');
            }}
          />
        )}

        {activeTab === 'templates' && (
          <TemplatesManagerView
            templates={server.templates}
            citizens={citizensList}
            globalLedger={server.globalLedger}
            onToggleTemplate={handleToggleTemplate}
            onAddTemplate={handleAddTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onResetSeed={() => {
              const seed = resetServerStateToSeed();
              setServer(seed);
              if (seed.citizens[11]) {
                const c = loadClientFromCitizen(seed.citizens[11], seed.templates);
                saveClientState(c);
                setClient(c);
              }
              notify('Демо-дані відновлено.', 'success');
            }}
            onClearServer={() => {
              const empty = resetServerStateToEmpty();
              setServer(empty);
              const emptyClient = createEmptyClientState();
              saveClientState(emptyClient);
              setClient(emptyClient);
              notify('Папку сервера очищено.', 'warn');
            }}
          />
        )}

        {activeTab === 'code' && (
          <CodeExportView
            serverIp={server.serverIp}
            onChangeServerIp={handleChangeServerIp}
            notify={notify}
          />
        )}
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 left-5 z-50 max-w-md px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl ${
            toast.tone === 'success'
              ? 'bg-[#0F2418] border-[#16A34A]/60 text-[#86EFAC]'
              : toast.tone === 'warn'
              ? 'bg-[#26190B] border-[#EA580C]/60 text-[#FDBA74]'
              : toast.tone === 'error'
              ? 'bg-[#261012] border-[#DC2626]/60 text-[#FCA5A5]'
              : 'bg-[#121C2B] border-[#1DE9B6]/50 text-[#99F6E4]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
