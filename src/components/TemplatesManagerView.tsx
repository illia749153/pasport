import React, { useState } from 'react';
import { Folder, FileJson, Plus, Trash2, Send, RotateCcw } from 'lucide-react';
import { DocumentTemplate, LedgerTransaction, ServerCitizenRecord } from '../types/passport';
import { formatDateTimeUk } from '../utils/passportMath';

interface TemplatesManagerViewProps {
  templates: DocumentTemplate[];
  citizens: ServerCitizenRecord[];
  globalLedger: LedgerTransaction[];
  onToggleTemplate: (id: string) => void;
  onAddTemplate: (tpl: DocumentTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onResetSeed: () => void;
  onClearServer: () => void;
}

const ACCENT_OPTIONS = ['#14B8A6', '#3B82F6', '#F59E0B', '#A855F7', '#EF4444'];

export const TemplatesManagerView: React.FC<TemplatesManagerViewProps> = ({
  templates,
  citizens,
  globalLedger,
  onToggleTemplate,
  onAddTemplate,
  onDeleteTemplate,
  onResetSeed,
  onClearServer,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [field1, setField1] = useState('');
  const [field2, setField2] = useState('');
  const [accent, setAccent] = useState('#14B8A6');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const fields = [field1, field2]
      .map((f) => f.trim())
      .filter(Boolean)
      .map((label, idx) => ({
        key: `field_${idx + 1}`,
        label,
        placeholder: '',
        required: true,
      }));
    if (fields.length === 0) return;

    const newTpl: DocumentTemplate = {
      id: `doc_${Date.now().toString(36)}`,
      title: title.trim(),
      description:
        description.trim() ||
        'Автоматично заповнює імʼя, прізвище, вік та фото з основного паспорта.',
      accentColor: accent,
      fields,
      active: true,
      createdAt: new Date().toISOString(),
    };
    onAddTemplate(newTpl);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Push Server Document Templates */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-bold text-white">Документи, які надсилає сервер</h2>
              <p className="text-xs text-[#8FA0B8] mt-1">
                Активні планки зʼявляються у всіх підключених клієнтів у вікні під паспортом і зберігаються у localStorage.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-4 rounded-xl bg-[#0E131B] border border-[#242E3D] flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: tpl.accentColor }}
                    />
                    <span className="text-sm font-bold text-white">{tpl.title}</span>
                  </div>
                  <div className="text-xs text-[#8FA0B8] mt-1">{tpl.description}</div>
                  <div className="text-[11px] text-[#64748B] mt-1.5">
                    Поля: {tpl.fields.map((f) => f.label).join(' · ')}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleTemplate(tpl.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      tpl.active
                        ? 'bg-[#16A34A]/20 border-[#16A34A]/45 text-[#86EFAC]'
                        : 'bg-[#1A2332] border-[#2D3A4E] text-[#94A3B8]'
                    }`}
                  >
                    {tpl.active ? 'Активний' : 'Вимкнено'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTemplate(tpl.id)}
                    className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F87171] hover:bg-[#1A2332] cursor-pointer"
                    aria-label="Видалити шаблон"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add new template form */}
        <form
          onSubmit={handleCreate}
          className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#60A5FA]" />
            Створити нову планку від сервера
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
                Назва документа
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
                Колір акценту
              </label>
              <div className="flex items-center gap-2 py-2">
                {ACCENT_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAccent(c)}
                    className={`w-7 h-7 rounded-md cursor-pointer transition-transform ${
                      accent === c ? 'ring-2 ring-white scale-105' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Колір ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
              Короткий опис
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
                Додаткове поле 1
              </label>
              <input
                type="text"
                value={field1}
                onChange={(e) => setField1(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#94A3B8] mb-1">
                Додаткове поле 2
              </label>
              <input
                type="text"
                value={field2}
                onChange={(e) => setField2(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white text-sm font-bold cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4" />
            Надіслати всім клієнтам
          </button>
        </form>
      </div>

      {/* Right: Simulated Server Folder & Ledger */}
      <aside className="lg:col-span-5 space-y-6">
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Folder className="w-4 h-4 text-[#60A5FA]" />
              Папка сервера: passport_data/
            </h3>
            <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
              {citizens.length + 2} файлів
            </span>
          </div>

          <div className="font-mono text-xs space-y-1.5 bg-[#0A0D12] border border-[#242E3D] rounded-xl p-4 max-h-60 overflow-y-auto text-[#CBD5E1]">
            <div className="flex items-center gap-2 text-[#93C5FD]">
              <FileJson className="w-3.5 h-3.5 shrink-0" />
              <span>templates.json ({templates.length})</span>
            </div>
            <div className="flex items-center gap-2 text-[#86EFAC]">
              <FileJson className="w-3.5 h-3.5 shrink-0" />
              <span>ledger.json ({globalLedger.length} tx)</span>
            </div>
            <div className="pt-1 text-[#64748B]">passports/</div>
            {citizens.map((rec) => (
              <div key={rec.passport.id} className="pl-4 flex items-center justify-between gap-2">
                <span className="truncate">
                  passport_{rec.passport.id}.json
                </span>
                <span className="text-[11px] text-[#64748B] shrink-0">
                  {rec.passport.firstName}
                </span>
              </div>
            ))}
            {citizens.length === 0 && (
              <div className="pl-4 text-[#475569]">(порожньо)</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              type="button"
              onClick={onResetSeed}
              className="py-2 px-3 rounded-lg bg-[#1A2332] hover:bg-[#243044] text-xs font-semibold text-[#E2E8F0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Відновити демо
            </button>
            <button
              type="button"
              onClick={onClearServer}
              className="py-2 px-3 rounded-lg bg-[#1A2332] hover:bg-[#2C1A1C] text-xs font-semibold text-[#FCA5A5] cursor-pointer"
            >
              Очистити папку
            </button>
          </div>
        </div>

        {/* Global Transaction Ledger */}
        <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white">Журнал транзакцій (txId)</h3>
            <span className="text-xs text-[#64748B] tabular-nums">
              {globalLedger.length}
            </span>
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {globalLedger.length === 0 ? (
              <div className="text-xs text-[#64748B] py-4 text-center">Транзакцій ще немає</div>
            ) : (
              globalLedger.slice(0, 20).map((tx) => (
                <div
                  key={tx.txId}
                  className="text-xs flex items-start justify-between gap-3 py-2 border-b border-[#1E2736] last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-[#E2E8F0] font-semibold truncate">
                      ID {tx.citizenId} · {tx.label}
                    </div>
                    <div className="font-mono text-[10px] text-[#64748B] truncate mt-0.5">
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
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
