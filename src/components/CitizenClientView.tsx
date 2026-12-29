import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FilePlus2,
  Maximize2,
  RefreshCw,
  UserPlus,
  WifiOff,
  AlertTriangle,
  Banknote,
  CalendarClock,
  X,
  Check,
  Users,
  Car,
  Clock,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  BirthMode,
  DocumentTemplate,
  IssuedDocument,
  LocalClientState,
  ServerCitizenRecord,
  VehicleType,
} from '../types/passport';
import {
  MIN_PASSPORT_ID,
  computeCurrentAge,
  formatCountdown,
  generateClientSecret,
  parseFlexibleBirthInput,
} from '../utils/passportMath';
import {
  downloadDataUrl,
  renderDocumentCanvasDataUrl,
  renderPassportCanvasDataUrl,
} from '../utils/canvasRenderer';
import { DEFAULT_PLACEHOLDER_PHOTO } from '../utils/samplePhotos';
import { VEHICLE_OPTIONS, getVehicleDataUrl, getVehicleOption } from '../utils/vehicles';
import { MAX_DRIVER_LICENSES, getDriverLicenses } from '../utils/mockServerStore';

interface CitizenClientViewProps {
  client: LocalClientState;
  citizensList: ServerCitizenRecord[];
  serverIp: string;
  isOfflineSimulated: boolean;
  onToggleOffline: () => void;
  simulatedYearOffset: number;
  onChangeYearOffset: (offset: number) => void;
  onCompleteOnboarding: (draft: {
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
  }) => { ok: boolean; error?: string };
  onRequestLoginByPassword: (password: string) => { ok: boolean; error?: string };
  onCheckDesiredId: (desiredId: number) => {
    available: boolean;
    desiredId: number;
    nearestFreeId: number;
  };
  onResolveLoginRequest: (requestId: string, approve: boolean) => void;
  onSimulateApproveWaitingLogin: () => void;
  onRequestDriverLicense: (vehicleType: VehicleType, holderName: string) => void;
  onSyncNow: () => void;
  onPayFine: (fineId: string) => void;
  onReplacePhoto: (newDataUrl: string, target: '__ALL__' | string) => void;
  onSaveDocument: (doc: IssuedDocument) => void;
  onSwitchToCitizen: (citizenId: number) => void;
  onStartFreshClient: () => void;
  onSimulateCollision: () => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'warn' | 'error') => void;
}

export const CitizenClientView: React.FC<CitizenClientViewProps> = ({
  client,
  citizensList,
  serverIp,
  isOfflineSimulated,
  onToggleOffline,
  simulatedYearOffset,
  onChangeYearOffset,
  onCompleteOnboarding,
  onRequestLoginByPassword,
  onCheckDesiredId,
  onResolveLoginRequest,
  onSimulateApproveWaitingLogin,
  onRequestDriverLicense,
  onSyncNow,
  onPayFine,
  onReplacePhoto,
  onSaveDocument,
  onSwitchToCitizen,
  onStartFreshClient,
  onSimulateCollision,
  notify,
}) => {
  // Onboarding state (ALL inputs start strictly EMPTY — zero placeholders!)
  const [authMode, setAuthMode] = useState<'create' | 'login'>('create');
  const [step, setStep] = useState<1 | 2>(1);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [password, setPassword] = useState('');
  const [birthRaw, setBirthRaw] = useState('');
  const [requestedId, setRequestedId] = useState('');
  const [idConflict, setIdConflict] = useState<{
    desiredId: number;
    nearestFreeId: number;
  } | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [formError, setFormError] = useState('');
  const desiredIdInputRef = useRef<HTMLInputElement | null>(null);

  // Parsed birth info from free-text field
  const [parsedBirth, setParsedBirth] = useState<{
    mode: BirthMode;
    birthDate: string;
    baseAge: number | null;
  } | null>(null);

  // Driver License request modal state
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType | null>(null);
  const [licenseStep, setLicenseStep] = useState<'pick' | 'confirm'>('pick');
  const [licenseHolderName, setLicenseHolderName] = useState('');
  const [licenseError, setLicenseError] = useState('');

  // Live countdown ticker for rejected driver license cooldown
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const cooldownUntilMs = client.licenseCooldown
    ? new Date(client.licenseCooldown.blockedUntil).getTime()
    : 0;
  const cooldownRemainingMs = Math.max(0, cooldownUntilMs - nowTick);
  const isLicenseBlocked = cooldownRemainingMs > 0;

  // Rendered canvas images
  const [passportImgUrl, setPassportImgUrl] = useState('');
  const [docImages, setDocImages] = useState<Record<string, string>>({});

  // Fullscreen image viewer
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);

  // Extra server document template modal
  const [activeTemplate, setActiveTemplate] = useState<DocumentTemplate | null>(null);
  const [docValues, setDocValues] = useState<Record<string, string>>({});
  const [docPhotoUrl, setDocPhotoUrl] = useState('');
  const [docError, setDocError] = useState('');

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetRef = useRef<'__ALL__' | string>('__ALL__');

  const currentYear = new Date().getFullYear() + simulatedYearOffset;

  // Render combined Passport + Driver License square card canvas
  useEffect(() => {
    let active = true;
    if (!client.passport) {
      setPassportImgUrl('');
      return;
    }
    const clientLicenses = getDriverLicenses(client);
    renderPassportCanvasDataUrl(client.passport, {
      yearOverride: currentYear,
      photoWarning: client.photoWarningAll,
      driverLicense: client.driverLicense,
      driverLicenses: clientLicenses,
      isBlocked: client.isBlocked,
    }).then((url) => {
      if (active) setPassportImgUrl(url);
    });
    return () => {
      active = false;
    };
  }, [
    client.passport,
    client.photoWarningAll,
    client.driverLicense,
    client.driverLicenses,
    client.isBlocked,
    currentYear,
  ]);

  // Render extra custom server documents (if any)
  useEffect(() => {
    let active = true;
    if (!client.passport || client.documents.length === 0) {
      setDocImages({});
      return;
    }
    const buildAll = async () => {
      const nextMap: Record<string, string> = {};
      for (const doc of client.documents) {
        const tpl = client.availableTemplates.find((t) => t.id === doc.templateId);
        const labels: Record<string, string> = {};
        tpl?.fields.forEach((f) => {
          labels[f.key] = f.label;
        });
        nextMap[doc.templateId] = await renderDocumentCanvasDataUrl(
          client.passport!,
          doc,
          labels,
          {
            yearOverride: currentYear,
            photoWarning: client.photoWarningDocs.includes(doc.templateId),
          }
        );
      }
      if (active) setDocImages(nextMap);
    };
    buildAll();
    return () => {
      active = false;
    };
  }, [
    client.passport,
    client.documents,
    client.availableTemplates,
    client.photoWarningDocs,
    currentYear,
  ]);

  const handleFileToDataUrl = (file: File, cb: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const rawUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        const maxW = 520;
        const maxH = 680;
        const scale = Math.min(1, maxW / (img.naturalWidth || maxW), maxH / (img.naturalHeight || maxH));
        const w = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || maxH) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cb(rawUrl);
          return;
        }
        ctx.fillStyle = '#0F1420';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        try {
          cb(canvas.toDataURL('image/jpeg', 0.78));
        } catch {
          cb(rawUrl);
        }
      };
      img.onerror = () => cb(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleStep1Next = () => {
    if (authMode === 'login') {
      if (!password.trim()) {
        setFormError('Введіть пароль.');
        return;
      }
      const res = onRequestLoginByPassword(password.trim());
      if (!res.ok) {
        setFormError(res.error || 'Акаунт не знайдено.');
        return;
      }
      setFormError('');
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setFormError('Введіть імʼя та прізвище.');
      return;
    }
    if (!password.trim()) {
      setFormError('Придумайте пароль.');
      return;
    }
    const parsed = parseFlexibleBirthInput(birthRaw);
    if (!parsed.ok) {
      setFormError(parsed.error || 'Некоректна дата народження або вік.');
      return;
    }
    const desiredTrim = requestedId.trim();
    if (desiredTrim) {
      const desiredNum = Number(desiredTrim);
      if (!Number.isInteger(desiredNum) || desiredNum < MIN_PASSPORT_ID) {
        setFormError(`Бажаний ID має бути цілим числом від ${MIN_PASSPORT_ID}.`);
        return;
      }
      const check = onCheckDesiredId(desiredNum);
      if (!check.available) {
        setParsedBirth({
          mode: parsed.mode,
          birthDate: parsed.birthDate,
          baseAge: parsed.baseAge,
        });
        setIdConflict({
          desiredId: check.desiredId,
          nearestFreeId: check.nearestFreeId,
        });
        setFormError('');
        return;
      }
    }
    setIdConflict(null);
    setParsedBirth({
      mode: parsed.mode,
      birthDate: parsed.birthDate,
      baseAge: parsed.baseAge,
    });
    setFormError('');
    setStep(2);
  };

  const handleFinish = () => {
    if (!photoDataUrl) {
      setFormError('Будь ласка, вставте фото для паспорта.');
      return;
    }
    if (!parsedBirth) {
      setStep(1);
      return;
    }
    const res = onCompleteOnboarding({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      password: password.trim(),
      birthMode: parsedBirth.mode,
      birthDate: parsedBirth.birthDate,
      birthRaw: birthRaw.trim(),
      baseAge: parsedBirth.baseAge,
      photoDataUrl,
      requestedId:
        Number(requestedId) >= MIN_PASSPORT_ID ? Number(requestedId) : MIN_PASSPORT_ID,
      clientSecret: generateClientSecret(),
    });
    if (!res.ok) {
      setStep(1);
      setFormError(res.error || 'Цей пароль вже зайнятий. Введіть інший.');
      return;
    }
    setFormError('');
    setStep(1);
    setFirstName('');
    setLastName('');
    setPassword('');
    setBirthRaw('');
    setRequestedId('');
    setIdConflict(null);
    setPhotoDataUrl('');
  };

  const allLicenses = getDriverLicenses(client);
  const usedVehicleTypes = new Set(allLicenses.map((l) => l.vehicleType));
  const hasPendingLicense = allLicenses.some((l) => l.status === 'pending');
  const canAddMoreLicenses =
    !isLicenseBlocked && !hasPendingLicense && allLicenses.length < MAX_DRIVER_LICENSES;

  const openLicenseModal = () => {
    if (!canAddMoreLicenses) return;
    setSelectedVehicle(null);
    setLicenseStep('pick');
    setLicenseHolderName('');
    setLicenseError('');
    setLicenseModalOpen(true);
  };

  const handleConfirmVehiclePick = (type: VehicleType) => {
    if (usedVehicleTypes.has(type)) return;
    setSelectedVehicle(type);
    setLicenseStep('confirm');
    setLicenseError('');
  };

  const handleSubmitLicense = () => {
    if (!selectedVehicle) {
      setLicenseError('Оберіть транспорт.');
      return;
    }
    onRequestDriverLicense(selectedVehicle, licenseHolderName.trim());
    setLicenseModalOpen(false);
  };

  const openDocumentModal = (tpl: DocumentTemplate) => {
    const existing = client.documents.find((d) => d.templateId === tpl.id);
    const initialVals: Record<string, string> = {};
    tpl.fields.forEach((f) => {
      initialVals[f.key] = existing?.values?.[f.key] || '';
    });
    setDocValues(initialVals);
    setDocPhotoUrl(existing?.photoDataUrl || client.passport?.photoDataUrl || '');
    setDocError('');
    setActiveTemplate(tpl);
  };

  const handleSaveDocModal = () => {
    if (!activeTemplate || !client.passport) return;
    for (const f of activeTemplate.fields) {
      if (f.required && !docValues[f.key]?.trim()) {
        setDocError(`Заповніть поле «${f.label}».`);
        return;
      }
    }
    const issued: IssuedDocument = {
      templateId: activeTemplate.id,
      title: activeTemplate.title,
      accentColor: activeTemplate.accentColor,
      values: { ...docValues },
      photoDataUrl: docPhotoUrl || client.passport.photoDataUrl,
      issuedAt: new Date().toISOString(),
    };
    onSaveDocument(issued);
    setActiveTemplate(null);
  };

  const triggerReplacePhoto = (target: '__ALL__' | string) => {
    replaceTargetRef.current = target;
    replaceInputRef.current?.click();
  };

  const isOnline = !isOfflineSimulated;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Main Interactive Client Frame */}
      <div className="lg:col-span-8">
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl overflow-hidden">
          <div className="px-5 py-3 bg-[#0E131B] border-b border-[#242E3D] flex items-center justify-between gap-4">
            <div className="text-xs font-mono text-[#8FA0B8] truncate">
              passport.html · {serverIp}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {client.passport && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1DE9B6] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Синхронізувати
                </button>
              )}
            </div>
          </div>

          <div className="p-6 md:p-8 min-h-[560px]">
            {/* Offline Wi-Fi / Server warning */}
            {!isOnline && (
              <div className="mb-5 px-4 py-3 rounded-xl bg-[#DC2626]/15 border border-[#DC2626]/45 text-[#FCA5A5] flex items-center gap-3 text-sm font-semibold">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>Немає звʼязку з Wi-Fi</span>
              </div>
            )}

            {/* Incoming cross-device login approval prompt on PRIMARY device */}
            {client.passport && client.loginRequests.length > 0 && (
              <div className="mb-5 space-y-2.5">
                {client.loginRequests.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-4 rounded-xl bg-[#162133] border border-[#3B82F6]/60 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ShieldCheck className="w-5 h-5 text-[#60A5FA] shrink-0" />
                      <div className="text-xs">
                        <div className="font-bold text-white">
                          Запит входу з іншого пристрою
                        </div>
                        <div className="text-[#94A3B8] mt-0.5">
                          {req.deviceLabel} намагається підключитись до цього акаунта.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResolveLoginRequest(req.requestId, true)}
                        className="w-10 h-10 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center cursor-pointer"
                        aria-label="Дозволити вхід"
                      >
                        <Check className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveLoginRequest(req.requestId, false)}
                        className="w-10 h-10 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center cursor-pointer"
                        aria-label="Відхилити вхід"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Citizen Top Header (when passport exists) */}
            {client.passport && (
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#242E3D]">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/40 flex items-center justify-center text-[#4ADE80] font-bold text-base">
                    $
                  </div>
                  <div className="leading-tight">
                    <div className="text-xl font-extrabold text-[#4ADE80] tabular-nums">
                      {client.balance}
                    </div>
                    <div className="text-[11px] text-[#8FA0B8]">Баланс монет</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-mono text-[#E6EDF5] tabular-nums">
                    ID {client.passport.id}
                  </div>
                  <div className="text-[11px] text-[#8FA0B8]">
                    Рік: {currentYear}
                  </div>
                </div>
              </div>
            )}

            {/* Waiting for approval on SECOND device */}
            {!client.passport && client.waitingLoginApproval ? (
              <div className="max-w-md mx-auto py-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#162133] border border-[#3B82F6]/50 flex items-center justify-center mx-auto">
                  <Clock className="w-7 h-7 text-[#60A5FA]" />
                </div>
                <h2 className="text-xl font-bold text-white">Очікуйте підтвердження</h2>
                <p className="text-xs text-[#8FA0B8]">
                  На основний пристрій надіслано запит на вхід до акаунта. Натисніть галочку там, щоб синхронізувати паспорт і баланс.
                </p>
                <div className="flex flex-col gap-2 pt-3">
                  <button
                    type="button"
                    onClick={onSimulateApproveWaitingLogin}
                    className="py-2.5 px-4 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                  >
                    Підтвердити зараз (тест основного пристрою)
                  </button>
                  <button
                    type="button"
                    onClick={onStartFreshClient}
                    className="py-2 px-4 rounded-lg text-xs text-[#8FA0B8] hover:text-white cursor-pointer"
                  >
                    Скасувати
                  </button>
                </div>
              </div>
            ) : !client.passport ? (
              /* ONBOARDING FLOW */
              <div className="max-w-md mx-auto py-2">
                {step === 1 ? (
                  <div>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0A0D12] border border-[#242E3D] mb-6">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('create');
                          setFormError('');
                        }}
                        className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                          authMode === 'create'
                            ? 'bg-[#1D2636] text-white'
                            : 'text-[#8FA0B8] hover:text-white'
                        }`}
                      >
                        Створити паспорт
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setFormError('');
                        }}
                        className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                          authMode === 'login'
                            ? 'bg-[#1D2636] text-white'
                            : 'text-[#8FA0B8] hover:text-white'
                        }`}
                      >
                        Увійти за паролем
                      </button>
                    </div>

                    {authMode === 'login' ? (
                      <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-white tracking-tight">
                          Вхід у мій акаунт
                        </h2>
                        <p className="text-xs text-[#8FA0B8]">
                          Введіть свій пароль та натисніть «Далі», щоб одразу увійти в акаунт.
                        </p>
                        <div>
                          <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                            Пароль
                          </label>
                          <input
                            type="text"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                          />
                        </div>
                        {formError && (
                          <div className="text-xs font-semibold text-[#F87171]">{formError}</div>
                        )}
                        <button
                          type="button"
                          onClick={handleStep1Next}
                          className="w-full mt-2 py-3 px-4 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-sm font-extrabold transition-colors cursor-pointer"
                        >
                          Далі
                        </button>
                      </div>
                    ) : (
                      <div>
                        <h2 className="text-2xl font-bold text-white tracking-tight">
                          Створення паспорта
                        </h2>
                        <p className="text-xs text-[#8FA0B8] mt-1.5 mb-5">
                          За створення паспорта нараховується 30 $.
                        </p>

                        <div className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                              <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                                Імʼя
                              </label>
                              <input
                                type="text"
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                                Прізвище
                              </label>
                              <input
                                type="text"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                              Пароль (для входу з іншого пристрою)
                            </label>
                            <input
                              type="text"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                              Дата народження (через крапку, пробіл, кому, без роздільників) або просто вік числом
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={birthRaw}
                              onChange={(e) => setBirthRaw(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white font-mono focus:outline-none focus:border-[#1DE9B6]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                              Бажаний ID (від {MIN_PASSPORT_ID}, необовʼязково)
                            </label>
                            <input
                              ref={desiredIdInputRef}
                              type="number"
                              min={MIN_PASSPORT_ID}
                              value={requestedId}
                              onChange={(e) => {
                                setRequestedId(e.target.value);
                                if (idConflict) setIdConflict(null);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white font-mono tabular-nums focus:outline-none focus:border-[#1DE9B6]"
                            />
                            {idConflict && (
                              <div className="mt-2.5 p-3.5 rounded-xl bg-[#261A10] border border-[#F59E0B]/55 space-y-2.5">
                                <div className="text-xs font-bold text-[#FDE68A]">
                                  Це ID зайнято. Вибрати найближчий або змінити?
                                </div>
                                <div className="text-[11px] text-[#CBD5E1] font-mono">
                                  Найближчий вільний ID: {idConflict.nearestFreeId}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRequestedId(String(idConflict.nearestFreeId));
                                      setIdConflict(null);
                                      setFormError('');
                                      setStep(2);
                                    }}
                                    className="py-2 px-3 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-xs font-extrabold cursor-pointer"
                                  >
                                    Вибрати найближчий
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIdConflict(null);
                                      setTimeout(() => {
                                        desiredIdInputRef.current?.focus();
                                        desiredIdInputRef.current?.select();
                                      }, 0);
                                    }}
                                    className="py-2 px-3 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-white text-xs font-bold cursor-pointer"
                                  >
                                    Змінити
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {formError && (
                            <div className="text-xs font-semibold text-[#F87171]">{formError}</div>
                          )}

                          <button
                            type="button"
                            onClick={handleStep1Next}
                            className="w-full mt-2 py-3 px-4 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-sm font-extrabold transition-colors cursor-pointer"
                          >
                            Далі
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight">
                      Вставити фото
                    </h2>
                    <p className="text-sm text-[#8FA0B8] mt-1.5 mb-6">
                      Це фото буде спільним для паспорта та водійських прав.
                    </p>

                    <div className="flex flex-col items-center">
                      <div className="w-40 h-52 rounded-xl overflow-hidden bg-[#0A0D12] border border-[#242E3D] flex items-center justify-center mb-5">
                        {photoDataUrl ? (
                          <img
                            src={photoDataUrl}
                            alt="Фото паспорта"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Camera className="w-8 h-8 text-[#475569]" />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2.5 mb-6">
                        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-sm font-semibold text-white cursor-pointer transition-colors">
                          <Camera className="w-4 h-4" />
                          Вставити фото
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleFileToDataUrl(file, setPhotoDataUrl);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setPhotoDataUrl(DEFAULT_PLACEHOLDER_PHOTO)}
                          className="px-4 py-2.5 rounded-lg bg-[#0A0D12] hover:bg-[#161E2B] border border-[#242E3D] text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer transition-colors"
                        >
                          Тестовий портрет
                        </button>
                      </div>

                      {formError && (
                        <div className="text-xs font-semibold text-[#F87171] mb-4">{formError}</div>
                      )}

                      <div className="w-full grid grid-cols-3 gap-3 pt-4 border-t border-[#242E3D]">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="py-3 px-4 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-sm font-semibold text-[#CBD5E1] cursor-pointer transition-colors"
                        >
                          Назад
                        </button>
                        <button
                          type="button"
                          onClick={handleFinish}
                          className="col-span-2 py-3 px-4 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-sm font-extrabold cursor-pointer transition-colors"
                        >
                          Завершити
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* MAIN CITIZEN SCREEN */
              <div className="space-y-5">
                {/* Blocked Status Notice */}
                {client.isBlocked && (
                  <div className="px-4 py-3 rounded-xl bg-[#DC2626]/20 border border-[#EF4444]/60 text-[#FCA5A5] text-sm font-bold flex items-center gap-2.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Паспорт заблоковано адміністратором. Дані приховано.</span>
                  </div>
                )}

                {/* Large Red Fine Buttons at top */}
                {client.pendingFines.map((fine) => (
                  <button
                    key={fine.fineId}
                    type="button"
                    onClick={() => onPayFine(fine.fineId)}
                    className="w-full py-4 px-5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-base flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-left">
                      <Banknote className="w-5 h-5 shrink-0" />
                      <span>
                        Штраф: {fine.amount} $ · {fine.reason}
                      </span>
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wide whitespace-nowrap shrink-0 underline underline-offset-4">
                      Сплатити
                    </span>
                  </button>
                ))}

                {/* Large Orange Photo Warning Buttons */}
                {client.photoWarningAll && (
                  <button
                    type="button"
                    onClick={() => triggerReplacePhoto('__ALL__')}
                    className="w-full py-4 px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold text-base flex items-center justify-between gap-4 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-left">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>Змінити фото всюди</span>
                    </span>
                    <span className="text-xs font-semibold whitespace-nowrap shrink-0 underline underline-offset-4">
                      Обрати фото
                    </span>
                  </button>
                )}

                {client.photoWarningDocs.map((tplId) => {
                  const tpl = client.availableTemplates.find((t) => t.id === tplId);
                  return (
                    <button
                      key={tplId}
                      type="button"
                      onClick={() => triggerReplacePhoto(tplId)}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-sm flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Змінити фото: {tpl?.title || tplId}</span>
                      </span>
                      <span className="text-xs underline underline-offset-4 shrink-0">Оновити</span>
                    </button>
                  );
                })}

                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleFileToDataUrl(file, (url) => {
                        onReplacePhoto(url, replaceTargetRef.current);
                      });
                    }
                    e.target.value = '';
                  }}
                />

                {/* Combined Square Passport + Driver License Image */}
                <div className="max-w-[540px] mx-auto">
                  {passportImgUrl ? (
                    <button
                      type="button"
                      onClick={() => setFullscreenSrc(passportImgUrl)}
                      className="block w-full rounded-[26px] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.005]"
                      aria-label="Відкрити паспорт на весь екран"
                    >
                      <img
                        src={passportImgUrl}
                        alt={`Цифровий паспорт ${client.passport.firstName} ${client.passport.lastName}`}
                        className="w-full h-auto block"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ) : (
                    <div className="aspect-square rounded-[26px] bg-[#0F1420] border-2 border-[#1DE9B6]/30 flex items-center justify-center text-sm text-[#64748B]">
                      Генерація зображення...
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        if (passportImgUrl && client.passport) {
                          downloadDataUrl(passportImgUrl, `passport_${client.passport.id}.png`);
                          notify(`Збережено passport_${client.passport.id}.png`, 'success');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-white cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Завантажити фото
                    </button>

                    <button
                      type="button"
                      onClick={() => passportImgUrl && setFullscreenSrc(passportImgUrl)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#8FA0B8] hover:text-white cursor-pointer transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      На весь екран
                    </button>
                  </div>
                </div>

                {/* Built-in «Водійські права» (до 3 на одному паспорті) */}
                <div className="pt-4 border-t border-[#242E3D] space-y-2.5">
                  {allLicenses.map((lic) =>
                    lic.status === 'pending' ? (
                      <div
                        key={lic.licenseId}
                        className="w-full py-3 px-4 rounded-xl bg-[#162133] border border-[#3B82F6]/45 text-[#93C5FD] flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-2.5 text-xs font-bold">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>Очікуйте ({lic.vehicleLabel})</span>
                        </div>
                        <span className="text-xs font-mono text-[#CBD5E1]">
                          ID {lic.licenseId}
                        </span>
                      </div>
                    ) : (
                      <div
                        key={lic.licenseId}
                        className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-[#0F2021] border border-[#1DE9B6]/35"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={getVehicleDataUrl(lic.vehicleType)}
                            alt={lic.vehicleLabel}
                            className="w-12 h-8 object-contain"
                          />
                          <div className="text-xs">
                            <div className="font-bold text-white">{lic.vehicleLabel}</div>
                            <div className="text-[#8FA0B8] font-mono">
                              ID {lic.licenseId} · {lic.holderName}
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {isLicenseBlocked ? (
                    <div className="w-full py-4 px-5 rounded-xl bg-[#261614] border border-[#EA580C]/50 text-[#FDBA74] flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5 text-sm font-bold">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>Заявку відхилено. Повторити через:</span>
                      </div>
                      <span className="font-mono text-base font-extrabold text-white tabular-nums">
                        {formatCountdown(cooldownRemainingMs)}
                      </span>
                    </div>
                  ) : hasPendingLicense ? (
                    <div className="w-full py-3.5 px-4 rounded-xl bg-[#162133] border border-[#3B82F6]/45 text-[#93C5FD] flex items-center justify-center gap-2.5 text-xs font-bold text-center">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Очікуйте відповіді адміністратора. Нові запити недоступні до рішення.</span>
                    </div>
                  ) : canAddMoreLicenses ? (
                    <button
                      type="button"
                      onClick={openLicenseModal}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#122629] hover:bg-[#173337] border border-[#1DE9B6]/50 text-[#1DE9B6] font-bold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Car className="w-4 h-4" />
                      {allLicenses.length === 0
                        ? 'Водійські права'
                        : `Додати водійські права (${allLicenses.length}/${MAX_DRIVER_LICENSES})`}
                    </button>
                  ) : (
                    <div className="w-full py-2.5 px-4 rounded-xl bg-[#0D131D] border border-[#242E3D] text-center text-xs font-semibold text-[#8FA0B8]">
                      Максимум водійських прав: {MAX_DRIVER_LICENSES}/{MAX_DRIVER_LICENSES}
                    </div>
                  )}
                </div>

                {/* Extra Issued Server Documents (if admin pushed custom templates) */}
                {client.documents.length > 0 && (
                  <div className="space-y-5 pt-4 border-t border-[#242E3D]">
                    {client.documents.map((doc) => {
                      const dUrl = docImages[doc.templateId];
                      return (
                        <div key={doc.templateId}>
                          {dUrl && (
                            <button
                              type="button"
                              onClick={() => setFullscreenSrc(dUrl)}
                              className="block w-full rounded-2xl overflow-hidden border border-[#242E3D] cursor-zoom-in"
                            >
                              <img
                                src={dUrl}
                                alt={doc.title}
                                className="w-full h-auto block"
                                referrerPolicy="no-referrer"
                              />
                            </button>
                          )}
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-xs text-[#8FA0B8]">{doc.title}</span>
                            <button
                              type="button"
                              onClick={() => {
                                if (dUrl && client.passport) {
                                  downloadDataUrl(
                                    dUrl,
                                    `${doc.templateId}_${client.passport.id}.png`
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-[#E2E8F0] cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              Завантажити
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Custom Server-Sent Document Window */}
                {client.availableTemplates.length > 0 && (
                  <div className="pt-4 border-t border-[#242E3D] space-y-2.5">
                    <h3 className="text-sm font-bold text-white">Інші документи від сервера</h3>
                    {client.availableTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => openDocumentModal(tpl)}
                        className="w-full text-left px-4 py-3.5 rounded-xl bg-[#161D28] hover:bg-[#1C2533] border border-[#242E3D] flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            <FilePlus2
                              className="w-4 h-4 shrink-0"
                              style={{ color: tpl.accentColor }}
                            />
                            <span className="truncate">{tpl.title}</span>
                          </div>
                          <div className="text-xs text-[#8FA0B8] mt-0.5 truncate">
                            {tpl.description}
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#1DE9B6] shrink-0">
                          Відкрити
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Control Sidebar: Testing Tools */}
      <aside className="lg:col-span-4 space-y-6">
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">Тестовий стенд звʼязку</h3>
            <p className="text-xs text-[#8FA0B8] mt-1">
              Перевіряйте офлайн-режим, зміну року та колізії ID у реальному часі.
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#242E3D]">
            <button
              type="button"
              onClick={onToggleOffline}
              className={`w-full py-2.5 px-3.5 rounded-lg text-xs font-semibold border flex items-center justify-between transition-colors cursor-pointer ${
                isOfflineSimulated
                  ? 'bg-[#DC2626]/20 border-[#DC2626]/50 text-[#FCA5A5]'
                  : 'bg-[#161D28] border-[#242E3D] text-[#E2E8F0] hover:bg-[#1E2736]'
              }`}
            >
              <span className="flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5" />
                {isOfflineSimulated ? 'Увімкнути Wi-Fi та сервер' : 'Імітувати відсутність Wi-Fi'}
              </span>
              <span className="text-[11px] font-mono">
                {isOfflineSimulated ? 'OFFLINE' : 'ONLINE'}
              </span>
            </button>

            <div className="p-3 rounded-lg bg-[#0E131B] border border-[#242E3D]">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#94A3B8] flex items-center gap-1.5 font-semibold">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Симуляція року
                </span>
                <span className="font-mono text-white font-semibold tabular-nums">
                  {currentYear} р.
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeYearOffset(0)}
                  className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer ${
                    simulatedYearOffset === 0
                      ? 'bg-[#1DE9B6] text-[#0A0D12]'
                      : 'bg-[#1A2332] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Поточний
                </button>
                <button
                  type="button"
                  onClick={() => onChangeYearOffset(simulatedYearOffset + 1)}
                  className="py-1.5 text-[11px] font-semibold rounded-md bg-[#1A2332] text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  +1 рік
                </button>
                <button
                  type="button"
                  onClick={() => onChangeYearOffset(simulatedYearOffset + 5)}
                  className="py-1.5 text-[11px] font-semibold rounded-md bg-[#1A2332] text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  +5 років
                </button>
              </div>
            </div>

            {client.passport && (
              <button
                type="button"
                onClick={onSimulateCollision}
                className="w-full py-2.5 px-3.5 rounded-lg text-xs font-semibold bg-[#161D28] hover:bg-[#1E2736] border border-[#242E3D] text-[#E2E8F0] transition-colors cursor-pointer text-left"
              >
                Перевірити колізію ID (+1)
              </button>
            )}
          </div>
        </div>

        {/* Citizen Switcher */}
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#8FA0B8]" />
              Профілі на сервері
            </h3>
            <span className="text-xs text-[#64748B] tabular-nums">{citizensList.length}</span>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {citizensList.map((rec) => {
              const isCurrent = client.passport?.id === rec.passport.id;
              return (
                <button
                  key={rec.passport.id}
                  type="button"
                  onClick={() => onSwitchToCitizen(rec.passport.id)}
                  className={`w-full px-3 py-2.5 rounded-lg text-left border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#112426] border-[#1DE9B6]/60 text-white'
                      : 'bg-[#0E131B] border-[#242E3D] text-[#CBD5E1] hover:bg-[#161E2B]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                      {rec.passport.firstName} {rec.passport.lastName}
                      {rec.isBlocked && <Lock className="w-3 h-3 text-[#EF4444] shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[#64748B] tabular-nums">
                      $ {rec.balance} · Пароль: {rec.passport.password}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#1DE9B6] tabular-nums shrink-0">
                    ID {rec.passport.id}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onStartFreshClient}
            className="w-full py-2.5 px-3.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Новий користувач або вхід
          </button>
        </div>
      </aside>

      {/* Driver License Vehicle Selection & Confirmation Modal */}
      {licenseModalOpen && client.passport && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#12171F] border border-[#1DE9B6]/45 rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-white">Водійські права</h3>
                <p className="text-xs text-[#8FA0B8] mt-0.5">
                  {licenseStep === 'pick'
                    ? 'Оберіть транспорт за картинкою.'
                    : 'Перевірте транспорт і введіть імʼя для посвідчення.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLicenseModalOpen(false)}
                className="p-1.5 rounded-lg text-[#8FA0B8] hover:text-white hover:bg-[#1A2332] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {licenseStep === 'pick' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {VEHICLE_OPTIONS.map((v) => {
                  const alreadyAdded = usedVehicleTypes.has(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => handleConfirmVehiclePick(v.id)}
                      className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-colors ${
                        alreadyAdded
                          ? 'bg-[#0A0D12] border-[#1F2937] opacity-45 cursor-not-allowed'
                          : 'bg-[#0D131D] hover:bg-[#13222A] border-[#242E3D] hover:border-[#1DE9B6] cursor-pointer'
                      }`}
                    >
                      <img
                        src={getVehicleDataUrl(v.id)}
                        alt={v.label}
                        className="w-24 h-14 object-contain"
                      />
                      <span className="text-sm font-bold text-white">
                        {v.label}
                        {alreadyAdded ? ' ✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : selectedVehicle ? (
              <div className="space-y-5">
                <div className="p-5 rounded-xl bg-[#0D131D] border border-[#1DE9B6]/50 flex flex-col items-center gap-2.5">
                  <img
                    src={getVehicleDataUrl(selectedVehicle)}
                    alt={getVehicleOption(selectedVehicle).label}
                    className="w-36 h-20 object-contain"
                  />
                  <div className="text-lg font-extrabold text-white">
                    {getVehicleOption(selectedVehicle).label}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                    Імʼя для водійського посвідчення
                  </label>
                  <input
                    type="text"
                    value={licenseHolderName}
                    onChange={(e) => setLicenseHolderName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                  />
                </div>

                <div className="text-xs text-[#8FA0B8]">
                  Фото автоматично береться з вашого основного паспорта (одне зображення для обох).
                </div>

                {licenseError && (
                  <div className="text-xs text-[#F87171] font-semibold">{licenseError}</div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setLicenseStep('pick')}
                    className="py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
                  >
                    Інший транспорт
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitLicense}
                    className="py-2.5 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-xs font-extrabold text-[#0A0D12] cursor-pointer"
                  >
                    Підтвердити та надіслати
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Fullscreen Image Overlay */}
      {fullscreenSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setFullscreenSrc(null)}
          className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={fullscreenSrc}
            alt="Повноекранний перегляд"
            className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl"
            referrerPolicy="no-referrer"
          />
          <div className="mt-4 text-xs text-[#94A3B8]">Натисніть будь-де, щоб закрити</div>
        </div>
      )}

      {/* Custom Server Document Fill Modal */}
      {activeTemplate && client.passport && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12171F] border border-[#242E3D] rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-bold text-white">{activeTemplate.title}</h3>
                <p className="text-xs text-[#8FA0B8] mt-0.5">{activeTemplate.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="p-1.5 rounded-lg text-[#8FA0B8] hover:text-white hover:bg-[#1A2332] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[#94A3B8] pb-3 mb-4 border-b border-[#242E3D]">
              З паспорта: <strong className="text-white">{client.passport.firstName} {client.passport.lastName}</strong>,{' '}
              {computeCurrentAge(
                client.passport.birthMode,
                client.passport.birthDate,
                client.passport.baseAge,
                client.passport.createdYear
              )}{' '}
              р.
            </div>

            <div className="flex flex-col items-center mb-4">
              <img
                src={docPhotoUrl || client.passport.photoDataUrl}
                alt="Фото документа"
                className="w-28 h-36 rounded-xl object-cover border border-[#242E3D] mb-2.5"
                referrerPolicy="no-referrer"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-white cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                Змінити фото
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileToDataUrl(file, setDocPhotoUrl);
                  }}
                />
              </label>
            </div>

            <div className="space-y-3">
              {activeTemplate.fields.map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
                    {f.label}
                  </label>
                  <input
                    type="text"
                    value={docValues[f.key] || ''}
                    onChange={(e) =>
                      setDocValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#1DE9B6]"
                  />
                </div>
              ))}
            </div>

            {docError && <div className="text-xs text-[#F87171] font-semibold mt-3">{docError}</div>}

            <div className="grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-[#242E3D]">
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-sm font-semibold text-[#CBD5E1] cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={handleSaveDocModal}
                className="py-2.5 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-sm font-extrabold text-[#0A0D12] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Зберегти
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
