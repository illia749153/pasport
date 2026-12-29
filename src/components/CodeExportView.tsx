import React, { useMemo, useState } from 'react';
import { Copy, Check, Download, FileCode2, Server, BookOpen } from 'lucide-react';
import {
  downloadTextFile,
  generatePassportHtml,
  generatePythonServer,
  generateReadmeTxt,
} from '../utils/codeGenerators';

interface CodeExportViewProps {
  serverIp: string;
  onChangeServerIp: (ip: string) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'warn' | 'error') => void;
}

type CodeFileTab = 'html' | 'python' | 'readme';

export const CodeExportView: React.FC<CodeExportViewProps> = ({
  serverIp,
  onChangeServerIp,
  notify,
}) => {
  const [activeFile, setActiveFile] = useState<CodeFileTab>('html');
  const [copied, setCopied] = useState(false);

  const { hostOnly, portNum } = useMemo(() => {
    const clean = serverIp.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const parts = clean.split(':');
    const p = Number(parts[1]);
    return {
      hostOnly: parts[0] || '192.168.31.223',
      portNum: Number.isInteger(p) && p > 0 && p < 65536 ? p : 8006,
    };
  }, [serverIp]);

  const htmlCode = useMemo(() => generatePassportHtml(serverIp), [serverIp]);
  const pythonCode = useMemo(
    () => generatePythonServer(portNum, 8007, hostOnly),
    [portNum, hostOnly]
  );
  const readmeCode = useMemo(() => generateReadmeTxt(serverIp, 8007), [serverIp]);

  const activeContent =
    activeFile === 'html' ? htmlCode : activeFile === 'python' ? pythonCode : readmeCode;
  const activeFilename =
    activeFile === 'html'
      ? 'passport.html'
      : activeFile === 'python'
      ? 'server.py'
      : 'README.txt';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      notify(`Скопійовано ${activeFilename}`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Не вдалося скопіювати автоматично — скористайтесь завантаженням файлу.', 'warn');
    }
  };

  const handleDownloadAll = () => {
    downloadTextFile('passport.html', htmlCode, 'text/html;charset=utf-8');
    setTimeout(() => downloadTextFile('server.py', pythonCode, 'text/x-python;charset=utf-8'), 200);
    setTimeout(() => downloadTextFile('README.txt', readmeCode, 'text/plain;charset=utf-8'), 400);
    notify('Завантажено passport.html, server.py та README.txt', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Configuration Bar */}
      <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl p-5 flex flex-wrap items-end justify-between gap-5">
        <div className="flex-1 min-w-[260px]">
          <label className="block text-xs font-semibold text-[#94A3B8] mb-1.5">
            IP-адреса та порт Python сервера (вшивається у passport.html)
          </label>
          <input
            type="text"
            value={serverIp}
            onChange={(e) => onChangeServerIp(e.target.value)}
            className="w-full max-w-xs px-3.5 py-2.5 rounded-lg bg-[#0A0D12] border border-[#242E3D] text-sm text-white font-mono focus:outline-none focus:border-[#3B82F6]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              downloadTextFile(
                activeFilename,
                activeContent,
                activeFile === 'html'
                  ? 'text/html;charset=utf-8'
                  : activeFile === 'python'
                  ? 'text/x-python;charset=utf-8'
                  : 'text/plain;charset=utf-8'
              );
              notify(`Завантажено ${activeFilename}`, 'success');
            }}
            className="px-4 py-2.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Завантажити {activeFilename}
          </button>
          <button
            type="button"
            onClick={handleDownloadAll}
            className="px-4 py-2.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Завантажити всі 3 файли
          </button>
        </div>
      </div>

      {/* File Selector + Code Viewer */}
      <div className="bg-[#12171F] border border-[#242E3D] rounded-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#0E131B] border-b border-[#242E3D] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0D12] border border-[#242E3D]">
            <button
              type="button"
              onClick={() => setActiveFile('html')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeFile === 'html'
                  ? 'bg-[#1D2636] text-white'
                  : 'text-[#8FA0B8] hover:text-white'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#60A5FA]" />
              passport.html
            </button>
            <button
              type="button"
              onClick={() => setActiveFile('python')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeFile === 'python'
                  ? 'bg-[#1D2636] text-white'
                  : 'text-[#8FA0B8] hover:text-white'
              }`}
            >
              <Server className="w-3.5 h-3.5 text-[#4ADE80]" />
              server.py
            </button>
            <button
              type="button"
              onClick={() => setActiveFile('readme')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                activeFile === 'readme'
                  ? 'bg-[#1D2636] text-white'
                  : 'text-[#8FA0B8] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#FBBF24]" />
              README.txt
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="px-3.5 py-1.5 rounded-lg bg-[#1A2332] hover:bg-[#243044] border border-[#2D3A4E] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Скопійовано' : 'Копіювати код'}
          </button>
        </div>

        <pre className="p-5 text-xs leading-relaxed font-mono text-[#D2DCE9] bg-[#0A0D12] overflow-auto max-h-[620px] whitespace-pre">
          <code>{activeContent}</code>
        </pre>
      </div>
    </div>
  );
};
