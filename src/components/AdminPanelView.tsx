import React, { useEffect, useState } from 'react';
import {
  Search,
  Eye,
  Trash2,
  AlertTriangle,
  Banknote,
  Wallet,
  CheckSquare,
  Square,
  X,
  SlidersHorizontal,
  Bell,
  Check,
  Lock,
  Unlock,
  Download,
  Image as ImageIcon,
} from 'lucide-react';
import {
  AdminScreenMode,
  DocumentTemplate,
  LicenseNotification,
  ServerCitizenRecord,
} from '../types/passport';
import { computeCurrentAge, formatDateTimeUk, isValidPassportId } from '../utils/passportMath';
import { downloadDataUrl, renderPassportCanvasDataUrl } from '../utils/canvasRenderer';
import { getVehicleDataUrl } from '../utils/vehicles';
import { getDriverLicenses } from '../utils/mockServerStore';

interface AdminPanelViewProps {
  citizens: ServerCitizenRecord[];
  templates: DocumentTemplate[];
  licenseNotifications: LicenseNotification[];
  serverIp: string;
  onSalary: (ids: number[], amount: number) => void;
  onFine: (ids: number[], amount: number, reason: string) => void;
  onPhotoWarning: (ids: number[], docTemplateId?: string) => void;
  onToggleBlock: (id: number, blocked: boolean) => void;
  onResolveLicenseNotif: (notifId: string, approve: boolean) => void;
  onDelete: (ids: number[], hard: boolean) => void;
  onInspectInClient: (id: number) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  citizens,
  templates,
  licenseNotifications,
  serverIp,
  onSalary,
  onFine,
  onPhotoWarning,
  onToggleBlock,
  onResolveLicenseNotif,
  onDelete,
  onInspectInClient,
}) => {
  const [screen, setScreen] = useState<AdminScreenMode>('check');

  // Notifications drawer
  const [notifsOpen, setNotifsOpen] = useState(false);
  const pendingNotifs = licenseNotifications.filter((n) => n.status === 'pending');

  // Check Screen state
  const [searchInput, setSearchInput] = useState('');
  const [isSearchCollapsed, setIsSearchCollapsed] = useState(false);
  const [searchedId, setSearchedId] = useState<number | null>(null);
  const [searchedCanvasUrl, setSearchedCanvasUrl] = useState('');

  // Browse Screen multi-select + drag-select state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Password visibility dot toggle
  const [showPasswords, setShowPasswords] = useState(false);

  // Full passport viewer / download modal
  const [photoViewerId, setPhotoViewerId] = useState<number | null>(null);
  const [photoViewerCardUrl, setPhotoViewerCardUrl] = useState('');

  // Pre-rendered passport cards for pending driver license notifications
  const [notifCardUrls, setNotifCardUrls] = useState<Record<number, string>>({});

  // Action menu modal
  const [menuIds, setMenuIds] = useState<number[] | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [activeSubMode, setActiveSubMode] = useState<
    'menu' | 'moneyMenu' | 'salary' | 'fine' | 'warn'
  >('menu');

  const foundCitizen =
    searchedId !== null ? citizens.find((c) => c.passport.id === searchedId) : undefined;

  useEffect(() => {
    let active = true;
    if (!foundCitizen) {
      setSearchedCanvasUrl('');
      return;
    }
    renderPassportCanvasDataUrl(foundCitizen.passport, {
      photoWarning: foundCitizen.photoWarningAll,
      driverLicense: foundCitizen.driverLicense,
      driverLicenses: getDriverLicenses(foundCitizen),
      isBlocked: foundCitizen.isBlocked,
    }).then((url) => {
      if (active) setSearchedCanvasUrl(url);
    });
    return () => {
      active = false;
    };
  }, [foundCitizen]);

  useEffect(() => {
    const stopDrag = () => setIsDragging(false);
    window.addEventListener('mouseup', stopDrag);
    return () => window.removeEventListener('mouseup', stopDrag);
  }, []);

  const photoViewerCitizen =
    photoViewerId !== null ? citizens.find((c) => c.passport.id === photoViewerId) : undefined;

  useEffect(() => {
    let active = true;
    if (!photoViewerCitizen) {
      setPhotoViewerCardUrl('');
      return;
    }
    renderPassportCanvasDataUrl(photoViewerCitizen.passport, {
      photoWarning: photoViewerCitizen.photoWarningAll,
      driverLicense: photoViewerCitizen.driverLicense,
      driverLicenses: getDriverLicenses(photoViewerCitizen),
      isBlocked: photoViewerCitizen.isBlocked,
    }).then((url) => {
      if (active) setPhotoViewerCardUrl(url);
    });
    return () => {
      active = false;
    };
  }, [photoViewerCitizen]);

  useEffect(() => {
    let active = true;
    if (!notifsOpen || pendingNotifs.length === 0) return;
    const renderCards = async () => {
      const ids = Array.from(new Set(pendingNotifs.map((n) => n.citizenId)));
      const next: Record<number, string> = {};
      for (const id of ids) {
        const rec = citizens.find((c) => c.passport.id === id);
        if (!rec) continue;
        next[id] = await renderPassportCanvasDataUrl(rec.passport, {
          photoWarning: rec.photoWarningAll,
          driverLicense: rec.driverLicense,
          driverLicenses: getDriverLicenses(rec),
          isBlocked: rec.isBlocked,
        });
      }
      if (active) setNotifCardUrls(next);
    };
    renderCards();
    return () => {
      active = false;
    };
  }, [notifsOpen, pendingNotifs.length, citizens]);

  const openPhotoViewer = (id: number) => {
    setPhotoViewerId(id);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(searchInput.trim());
    setIsSearchCollapsed(true);
    if (!isValidPassportId(num)) {
      setSearchedId(-1);
      return;
    }
    setSearchedId(num);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allSelected = citizens.length > 0 && selectedIds.length === citizens.length;

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(citizens.map((c) => c.passport.id));
    }
  };

  const openActionModal = (
    ids: number[],
    subMode: 'menu' | 'moneyMenu' | 'salary' | 'fine' | 'warn' = 'menu'
  ) => {
    if (ids.length === 0) return;
    setMenuIds(ids);
    setActiveSubMode(subMode);
    setAmountInput('');
    setReasonInput('');
  };

  const closeModal = () => {
    setMenuIds(null);
    setActiveSubMode('menu');
  };

  const singleModalCitizen =
    menuIds && menuIds.length === 1
      ? citizens.find((x) => x.passport.id === menuIds[0])
      : undefined;

  const modalTitle = (() => {
    if (!menuIds || menuIds.length === 0) return '';
    if (menuIds.length === 1 && singleModalCitizen) {
      return `${singleModalCitizen.passport.firstName} ${singleModalCitizen.passport.lastName} · ID ${singleModalCitizen.passport.id}`;
    }
    return `Групова дія · обрано ${menuIds.length}`;
  })();

  return (
    <div className="space-y-6 pb-20">
      {/* Top Admin Bar: 2 Screen Tabs + Top-Right Notifications Bell */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#242E3D]">
        <div className="flex items-center gap-2 p-1 rounded-xl bg-[#12171F] border border-[#242E3D]">
          <button
            type="button"
            onClick={() => setScreen('check')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              screen === 'check'
                ? 'bg-[#1DE9B6] text-[#0A0D12]'
                : 'text-[#8FA0B8] hover:text-white'
            }`}
          >
            Екран перевірки
          </button>
          <button
            type="button"
            onClick={() => setScreen('browse')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              screen === 'browse'
                ? 'bg-[#1DE9B6] text-[#0A0D12]'
                : 'text-[#8FA0B8] hover:text-white'
            }`}
          >
            Екран перегляду
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-mono text-[#8FA0B8] hidden sm:block">
            http://{serverIp} · {citizens.length} паспортів
          </div>

          {/* Small dot checkbox toggle to reveal passwords */}
          <label className="inline-flex items-center gap-2 px-2.5 py-2 rounded-lg bg-[#12171F] border border-[#242E3D] hover:border-[#1DE9B6]/50 cursor-pointer select-none whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={showPasswords}
              onChange={(e) => setShowPasswords(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                showPasswords
                  ? 'bg-[#1DE9B6] border-[#1DE9B6]'
                  : 'bg-[#0A0D12] border-[#64748B]'
              }`}
            >
              {showPasswords && <Check className="w-2.5 h-2.5 text-[#0A0D12] stroke-[3]" />}
            </span>
            <span className="text-[11px] font-bold text-[#CBD5E1]">Паролі</span>
          </label>

          {/* Notifications button (top-right corner) */}
          <button
            type="button"
            onClick={() => setNotifsOpen(true)}
            className={`relative px-3.5 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              pendingNotifs.length > 0
                ? 'bg-[#16252B] border-[#1DE9B6] text-[#1DE9B6]'
                : 'bg-[#12171F] border-[#242E3D] text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Повідомлення</span>
            {pendingNotifs.length > 0 && (
              <span className="font-mono font-extrabold text-[#0A0D12] bg-[#1DE9B6] px-1.5 py-0.5 rounded text-[11px] tabular-nums">
                {pendingNotifs.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SCREEN 1: Екран перевірки */}
      {screen === 'check' && (
        <div>
          <form
            onSubmit={handleSearchSubmit}
            className={`transition-all duration-200 ${
              isSearchCollapsed
                ? 'bg-[#12171F] border border-[#242E3D] rounded-xl p-3 mb-6'
                : 'max-w-lg mx-auto my-12 bg-[#12171F] border border-[#242E3D] rounded-2xl p-6'
            }`}
          >
            {!isSearchCollapsed && (
              <div className="mb-4">
                <h2 className="text-xl font-bold text-white">Перевірка паспорта за ID</h2>
                <p className="text-xs text-[#8FA0B8] mt-1">
                  Після натискання «Пошук» панель згорнеться вгору.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#94A3B8]">
                ID паспорта (від 11)
              </label>
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={11}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white font-mono tabular-nums focus:outline-none focus:border-[#1DE9B6]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Пошук
                </button>
                {isSearchCollapsed && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchCollapsed(false);
                      setSearchedId(null);
                    }}
                    className="px-3 py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-xs font-semibold text-[#CBD5E1] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Скинути
                  </button>
                )}
              </div>
            </div>
          </form>

          {searchedId !== null && !foundCitizen && (
            <div className="max-w-lg mx-auto bg-[#12171F] border border-[#242E3D] rounded-2xl p-10 text-center">
              <div className="text-lg font-bold text-white mb-1">
                Такого паспорта не існує
              </div>
            </div>
          )}

          {foundCitizen && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-7 max-w-[540px] mx-auto w-full">
                {searchedCanvasUrl && (
                  <button
                    type="button"
                    onClick={() => openActionModal([foundCitizen.passport.id], 'menu')}
                    className="block w-full rounded-[26px] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={searchedCanvasUrl}
                      alt={`Паспорт ID ${foundCitizen.passport.id}`}
                      className="w-full h-auto block"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                )}
              </div>

              <div className="xl:col-span-5 bg-[#12171F] border border-[#242E3D] rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#242E3D]">
                  <div>
                    <div className="text-base font-bold text-white">
                      {foundCitizen.passport.firstName} {foundCitizen.passport.lastName}
                    </div>
                    <div className="text-xs text-[#8FA0B8] mt-0.5 tabular-nums">
                      ID {foundCitizen.passport.id} ·{' '}
                      {computeCurrentAge(
                        foundCitizen.passport.birthMode,
                        foundCitizen.passport.birthDate,
                        foundCitizen.passport.baseAge,
                        foundCitizen.passport.createdYear
                      )}{' '}
                      р.
                    </div>
                    {showPasswords && (
                      <div className="text-xs font-mono text-[#1DE9B6] mt-1">
                        Пароль: {foundCitizen.passport.password || '—'}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-[#4ADE80] tabular-nums">
                      $ {foundCitizen.balance}
                    </div>
                    <div className="text-[11px] text-[#64748B]">баланс</div>
                  </div>
                </div>

                {/* Big Red Lock / Block Button */}
                <button
                  type="button"
                  onClick={() =>
                    onToggleBlock(foundCitizen.passport.id, !foundCitizen.isBlocked)
                  }
                  className={`w-full py-3.5 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    foundCitizen.isBlocked
                      ? 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                      : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                  }`}
                >
                  {foundCitizen.isBlocked ? (
                    <>
                      <Unlock className="w-4 h-4" />
                      Розблокувати
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      Заблокувати
                    </>
                  )}
                </button>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => openActionModal([foundCitizen.passport.id], 'moneyMenu')}
                    className="py-2.5 px-3 rounded-lg bg-[#10291C] hover:bg-[#153624] border border-[#22C55E]/60 text-[#4ADE80] text-lg font-extrabold inline-flex items-center justify-center cursor-pointer"
                    aria-label="Операції з грошима"
                  >
                    $
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionModal([foundCitizen.passport.id], 'warn')}
                    className="py-2.5 px-3 rounded-lg bg-[#EA580C]/20 hover:bg-[#EA580C]/30 border border-[#EA580C]/45 text-[#FDBA74] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Фото
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionModal([foundCitizen.passport.id], 'menu')}
                    className="py-2.5 px-3 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-[#E2E8F0] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Дії
                  </button>
                </div>

                {/* Transactions */}
                <div className="pt-3 border-t border-[#242E3D]">
                  <div className="text-xs font-bold text-[#94A3B8] mb-2">
                    Останні транзакції
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {foundCitizen.transactions
                      .slice()
                      .reverse()
                      .slice(0, 6)
                      .map((tx) => (
                        <div
                          key={tx.txId}
                          className="text-xs flex items-center justify-between gap-2 py-1 border-b border-[#1E2736] last:border-b-0"
                        >
                          <div className="min-w-0">
                            <div className="text-[#CBD5E1] truncate">{tx.label}</div>
                            <div className="text-[10px] font-mono text-[#64748B] truncate">
                              {tx.txId} · {formatDateTimeUk(tx.createdAt)}
                            </div>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums shrink-0 ${
                              tx.amount >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'
                            }`}
                          >
                            {tx.amount >= 0 ? '+' : ''}
                            {tx.amount} $
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCREEN 2: Екран перегляду */}
      {screen === 'browse' && (
        <div className="drag-select-none">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs text-[#8FA0B8]">
            <span>
              Затисніть мишку і проведіть по паспортах для групового вибору або натисніть для відкриття меню.
            </span>
            {selectedIds.length > 0 && (
              <span className="font-semibold text-[#1DE9B6] tabular-nums">
                Виділено: {selectedIds.length}
              </span>
            )}
          </div>

          {citizens.length === 0 ? (
            <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-12 text-center text-sm text-[#8FA0B8]">
              На сервері ще немає паспортів.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {citizens.map((rec) => {
                const isSelected = selectedIds.includes(rec.passport.id);
                const age = computeCurrentAge(
                  rec.passport.birthMode,
                  rec.passport.birthDate,
                  rec.passport.baseAge,
                  rec.passport.createdYear
                );
                const unpaidFines = rec.pendingFines.filter((f) => !f.paid).length;

                return (
                  <div
                    key={rec.passport.id}
                    onMouseDown={() => setIsDragging(true)}
                    onMouseEnter={() => {
                      if (isDragging && !isSelected) {
                        setSelectedIds((prev) => [...prev, rec.passport.id]);
                      }
                    }}
                    onClick={() => {
                      if (selectedIds.length > 0) {
                        toggleSelect(rec.passport.id);
                      } else {
                        openActionModal([rec.passport.id], 'menu');
                      }
                    }}
                    className={`rounded-2xl p-4 border transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-[#122629] border-[#1DE9B6] ring-1 ring-[#1DE9B6]'
                        : rec.isBlocked
                        ? 'bg-[#211316] border-[#EF4444]/60'
                        : 'bg-[#12171F] border-[#242E3D] hover:border-[#1DE9B6]/50'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={rec.passport.photoDataUrl}
                        alt={`${rec.passport.firstName} ${rec.passport.lastName}`}
                        className="w-16 h-20 rounded-xl object-cover bg-[#0A0D12] border border-[#242E3D] shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-sm text-white truncate flex items-center gap-1.5">
                            {rec.passport.firstName} {rec.passport.lastName}
                            {rec.isBlocked && (
                              <Lock className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                            )}
                          </div>
                          <span className="font-mono text-sm font-bold text-[#1DE9B6] tabular-nums shrink-0">
                            {rec.passport.id}
                          </span>
                        </div>

                        <div className="text-xs text-[#8FA0B8] mt-1 tabular-nums">
                          {age} р. · Баланс{' '}
                          <span className="text-[#4ADE80] font-bold">$ {rec.balance}</span>
                        </div>
                        {showPasswords && (
                          <div className="text-[11px] font-mono text-[#1DE9B6] mt-1 truncate">
                            Пароль: {rec.passport.password || '—'}
                          </div>
                        )}

                        <div className="text-[11px] mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[#94A3B8]">
                          {rec.isBlocked && (
                            <span className="text-[#FCA5A5] font-semibold">Заблоковано</span>
                          )}
                          {getDriverLicenses(rec)
                            .filter((l) => l.status === 'approved')
                            .map((l) => (
                              <span key={l.licenseId} className="text-[#1DE9B6] font-semibold">
                                {l.vehicleLabel} ({l.licenseId})
                              </span>
                            ))}
                          {getDriverLicenses(rec).some((l) => l.status === 'pending') && (
                            <span className="text-[#60A5FA] font-semibold">
                              Заявка на права ({getDriverLicenses(rec).filter((l) => l.status === 'pending').length})
                            </span>
                          )}
                          {unpaidFines > 0 && (
                            <span className="text-[#F87171] font-semibold">
                              Штрафів: {unpaidFines}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#1E2736] flex items-center justify-between text-xs">
                      <span className="text-[#64748B]">
                        {isSelected ? 'Обрано' : 'Меню'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelect(rec.passport.id);
                        }}
                        className="text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#1DE9B6]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Fixed Bottom-Right Select All Bar */}
          <div className="fixed bottom-5 right-5 z-40 flex flex-wrap items-center gap-2 bg-[#12171F]/95 backdrop-blur-md border border-[#2D3A4E] rounded-xl p-2 shadow-2xl">
            {selectedIds.length > 0 && (
              <>
                <span className="text-xs font-semibold text-[#94A3B8] px-2 tabular-nums">
                  {selectedIds.length} обрано
                </span>
                <button
                  type="button"
                  onClick={() => openActionModal(selectedIds, 'moneyMenu')}
                  className="px-4 py-1.5 rounded-lg bg-[#10291C] hover:bg-[#153624] border border-[#22C55E]/60 text-[#4ADE80] text-lg font-extrabold cursor-pointer leading-none"
                  aria-label="Операції з грошима"
                >
                  $
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleToggleSelectAll}
              className="px-4 py-2 rounded-lg bg-[#1D2636] hover:bg-[#273348] border border-[#344259] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {allSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-[#1DE9B6]" />
              ) : (
                <Square className="w-3.5 h-3.5 text-[#94A3B8]" />
              )}
              {allSelected ? 'Зняти виділення' : 'Виділити все'}
            </button>
          </div>
        </div>
      )}

      {/* Admin Notifications Drawer (Driver License Requests) */}
      {notifsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex justify-end">
          <div className="w-full max-w-md bg-[#12171F] border-l border-[#242E3D] h-full flex flex-col">
            <div className="px-5 py-4 border-b border-[#242E3D] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Повідомлення</h3>
                <p className="text-xs text-[#8FA0B8]">
                  Запити на створення водійських прав
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotifsOpen(false)}
                className="p-1.5 rounded-lg text-[#8FA0B8] hover:text-white hover:bg-[#1A2332] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {pendingNotifs.length === 0 ? (
                <div className="text-center py-12 text-xs text-[#64748B]">
                  Нових запитів немає.
                </div>
              ) : (
                pendingNotifs.map((n) => {
                  const rec = citizens.find((c) => c.passport.id === n.citizenId);
                  return (
                    <div
                      key={n.notifId}
                      className="rounded-2xl p-4 bg-[#0D131D] border border-[#1DE9B6]/45 space-y-3.5"
                    >
                      {rec && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPhotoViewer(rec.passport.id)}
                            className="block w-full rounded-2xl overflow-hidden bg-[#0A0D12] border border-[#242E3D] cursor-zoom-in"
                            aria-label="Відкрити весь паспорт"
                          >
                            {notifCardUrls[rec.passport.id] ? (
                              <img
                                src={notifCardUrls[rec.passport.id]}
                                alt={`Паспорт ${rec.passport.firstName} ${rec.passport.lastName}`}
                                className="w-full h-auto block"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="py-10 text-center text-xs text-[#8FA0B8]">
                                Завантаження паспорта...
                              </div>
                            )}
                          </button>

                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {rec.passport.firstName} {rec.passport.lastName}
                              </div>
                              <div className="text-[#8FA0B8] font-mono">
                                ID {rec.passport.id} ·{' '}
                                {computeCurrentAge(
                                  rec.passport.birthMode,
                                  rec.passport.birthDate,
                                  rec.passport.baseAge,
                                  rec.passport.createdYear
                                )}{' '}
                                р.
                              </div>
                            </div>
                            <div className="text-[11px] text-[#94A3B8] text-right shrink-0">
                              Імʼя в правах:
                              <div className="text-white font-semibold">{n.holderName}</div>
                            </div>
                          </div>
                        </>
                      )}

                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#121C29] border border-[#242E3D]">
                        <div className="flex items-center gap-3">
                          <img
                            src={getVehicleDataUrl(n.vehicleType)}
                            alt={n.vehicleLabel}
                            className="w-14 h-9 object-contain"
                          />
                          <div>
                            <div className="text-sm font-bold text-white">{n.vehicleLabel}</div>
                            <div className="text-[11px] text-[#64748B]">
                              {formatDateTimeUk(n.createdAt)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => onResolveLicenseNotif(n.notifId, true)}
                          className="py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          Дозволити
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveLicenseNotif(n.notifId, false)}
                          className="py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          Відхилити
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action Menu Modal */}
      {menuIds && menuIds.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12171F] border border-[#242E3D] rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4 pb-3 mb-4 border-b border-[#242E3D]">
              <div>
                <h3 className="text-base font-bold text-white">{modalTitle}</h3>
                {showPasswords && singleModalCitizen && (
                  <div className="text-xs font-mono text-[#1DE9B6] mt-1">
                    Пароль: {singleModalCitizen.passport.password || '—'}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg text-[#8FA0B8] hover:text-white hover:bg-[#1A2332] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeSubMode === 'menu' && (
              <div className="space-y-2">
                {menuIds.length === 1 && singleModalCitizen && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        openPhotoViewer(singleModalCitizen.passport.id);
                        closeModal();
                      }}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#1DE9B6]/35 text-sm font-semibold text-[#E2E8F0] flex items-center gap-2.5 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#1DE9B6]" />
                      Переглянути паспорт
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onInspectInClient(menuIds[0]);
                        closeModal();
                      }}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-sm font-semibold text-white flex items-center gap-2.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-[#1DE9B6]" />
                      Переглянути у клієнті
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleBlock(
                          singleModalCitizen.passport.id,
                          !singleModalCitizen.isBlocked
                        );
                        closeModal();
                      }}
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-bold flex items-center gap-2.5 cursor-pointer ${
                        singleModalCitizen.isBlocked
                          ? 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                          : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                      }`}
                    >
                      {singleModalCitizen.isBlocked ? (
                        <>
                          <Unlock className="w-4 h-4" />
                          Розблокувати
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          Заблокувати
                        </>
                      )}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setActiveSubMode('moneyMenu')}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#10291C] hover:bg-[#153624] border border-[#22C55E]/60 text-xl font-extrabold text-[#4ADE80] flex items-center justify-center cursor-pointer"
                  aria-label="Операції з грошима"
                >
                  $
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubMode('warn')}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#EA580C]/20 hover:bg-[#EA580C]/30 border border-[#EA580C]/40 text-sm font-bold text-[#FDBA74] flex items-center gap-2.5 cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Попередити про зміну фото
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(menuIds, false);
                    setSelectedIds([]);
                    closeModal();
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#1A2332] hover:bg-[#2A1B1D] border border-[#2D3A4E] text-sm font-semibold text-[#FCA5A5] flex items-center gap-2.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Видалити (команда пристрою)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(menuIds, true);
                    setSelectedIds([]);
                    closeModal();
                  }}
                  className="w-full py-2 px-4 rounded-lg text-xs font-semibold text-[#94A3B8] hover:text-[#FCA5A5] cursor-pointer text-left"
                >
                  Видалити одразу з папки сервера
                </button>
              </div>
            )}

            {activeSubMode === 'moneyMenu' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveSubMode('salary')}
                  className="w-full py-3 px-4 rounded-lg bg-[#16A34A]/20 hover:bg-[#16A34A]/30 border border-[#16A34A]/45 text-sm font-bold text-[#86EFAC] flex items-center gap-2.5 cursor-pointer"
                >
                  <Wallet className="w-4 h-4" />
                  Зарплата (+ $)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubMode('fine')}
                  className="w-full py-3 px-4 rounded-lg bg-[#DC2626]/20 hover:bg-[#DC2626]/30 border border-[#DC2626]/45 text-sm font-bold text-[#FCA5A5] flex items-center gap-2.5 cursor-pointer"
                >
                  <Banknote className="w-4 h-4" />
                  Штраф (- $)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubMode('menu')}
                  className="w-full py-2 text-xs text-[#8FA0B8] hover:text-white cursor-pointer"
                >
                  Назад
                </button>
              </div>
            )}

            {activeSubMode === 'salary' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                    Сума зарплати ($)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-white text-sm font-mono tabular-nums focus:outline-none focus:border-[#22C55E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSubMode('menu')}
                    className="py-2.5 rounded-lg bg-[#1A2332] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
                  >
                    Назад
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(amountInput);
                      if (amt > 0) {
                        onSalary(menuIds, amt);
                        setSelectedIds([]);
                        closeModal();
                      }
                    }}
                    className="py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white cursor-pointer"
                  >
                    Нарахувати
                  </button>
                </div>
              </div>
            )}

            {activeSubMode === 'fine' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                    Сума штрафу ($)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-white text-sm font-mono tabular-nums focus:outline-none focus:border-[#EF4444]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
                    Причина
                  </label>
                  <input
                    type="text"
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-white text-sm focus:outline-none focus:border-[#EF4444]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSubMode('menu')}
                    className="py-2.5 rounded-lg bg-[#1A2332] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
                  >
                    Назад
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(amountInput);
                      if (amt > 0) {
                        onFine(menuIds, amt, reasonInput.trim() || 'Штраф');
                        setSelectedIds([]);
                        closeModal();
                      }
                    }}
                    className="py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
                  >
                    Виставити штраф
                  </button>
                </div>
              </div>
            )}

            {activeSubMode === 'warn' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onPhotoWarning(menuIds);
                    closeModal();
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-xs font-bold text-white cursor-pointer"
                >
                  Попередити всюди
                </button>
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onPhotoWarning(menuIds, tpl.id);
                      closeModal();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-white cursor-pointer text-left"
                  >
                    Лише для «{tpl.title}»
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveSubMode('menu')}
                  className="w-full py-2 text-xs text-[#8FA0B8] hover:text-white cursor-pointer"
                >
                  Назад
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Passport View & Download Modal */}
      {photoViewerCitizen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setPhotoViewerId(null)}
        >
          <div
            className="w-full max-w-xl bg-[#12171F] border border-[#242E3D] rounded-2xl p-5 space-y-4 max-h-[94vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  {photoViewerCitizen.passport.firstName}{' '}
                  {photoViewerCitizen.passport.lastName} · ID{' '}
                  {photoViewerCitizen.passport.id}
                </h3>
                {showPasswords && (
                  <div className="text-xs font-mono text-[#1DE9B6] mt-0.5">
                    Пароль: {photoViewerCitizen.passport.password || '—'}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPhotoViewerId(null)}
                className="p-1.5 rounded-lg text-[#8FA0B8] hover:text-white hover:bg-[#1A2332] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#0A0D12] border border-[#242E3D] rounded-xl p-3 flex items-center justify-center overflow-hidden">
              {photoViewerCardUrl ? (
                <img
                  src={photoViewerCardUrl}
                  alt={`Паспорт ID ${photoViewerCitizen.passport.id}`}
                  className="max-h-[68vh] w-auto rounded-2xl object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="py-16 text-xs text-[#8FA0B8]">Завантаження паспорта...</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPhotoViewerId(null)}
                className="py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-xs font-bold text-[#CBD5E1] cursor-pointer"
              >
                Закрити
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!photoViewerCardUrl) return;
                  downloadDataUrl(
                    photoViewerCardUrl,
                    `passport_${photoViewerCitizen.passport.id}.png`
                  );
                }}
                className="py-2.5 rounded-lg bg-[#1DE9B6] hover:bg-[#14C99B] text-[#0A0D12] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Завантажити паспорт
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
