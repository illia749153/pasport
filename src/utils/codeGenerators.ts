export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function generatePassportHtml(serverAddress = '192.168.31.223:8006'): string {
  const cleanAddr = serverAddress.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return `<!doctype html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Цифровий Паспорт</title>
  <style>
    :root {
      --bg:#0a0d12; --surface:#12171f; --s2:#181f2a; --border:rgba(255,255,255,0.1);
      --text:#e6edf5; --muted:#8fa0b8; --mint:#1de9b6; --green:#22c55e; --orange:#f97316; --red:#ef4444;
    }
    * {
      box-sizing:border-box; margin:0; padding:0;
      user-select:none; -webkit-user-select:none; -ms-user-select:none; -webkit-touch-callout:none;
    }
    body {
      background:var(--bg); color:var(--text);
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
      min-height:100vh; padding:16px;
    }
    .app { max-width:580px; margin:0 auto; padding-bottom:48px; }
    .topbar { display:flex; align-items:center; justify-content:space-between; padding:12px 0 16px; border-bottom:1px solid var(--border); margin-bottom:16px; }
    .coins { font-size:20px; font-weight:800; color:#4ade80; font-variant-numeric:tabular-nums; }
    .server-hint { font-size:12px; color:var(--muted); font-family:monospace; }
    .banner { padding:12px 16px; border-radius:12px; margin-bottom:12px; font-size:14px; font-weight:700; display:none; }
    .banner.show { display:block; }
    .banner.offline { background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.45); color:#fca5a5; }
    .banner.info { background:rgba(29,233,182,.1); border:1px solid rgba(29,233,182,.35); color:#99f6e4; }
    .big-btn { width:100%; border:none; border-radius:14px; padding:15px 18px; font-size:16px; font-weight:800; cursor:pointer; margin-bottom:12px; }
    .big-btn.fine { background:var(--red); color:#fff; }
    .big-btn.warn { background:var(--orange); color:#0a0d12; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:22px; margin-bottom:16px; }
    h1 { font-size:22px; margin-bottom:6px; }
    p.sub { font-size:13px; color:var(--muted); margin-bottom:14px; }
    label { display:block; font-size:12px; color:var(--muted); margin:12px 0 6px; font-weight:700; }
    input[type="text"], input[type="number"] {
      width:100%; background:var(--bg); border:1px solid var(--border); color:#fff;
      border-radius:10px; padding:12px 14px; font-size:15px;
    }
    input:focus { outline:none; border-color:var(--mint); }
    .seg { display:grid; grid-template-columns:1fr 1fr; gap:6px; background:var(--bg); padding:4px; border-radius:10px; border:1px solid var(--border); margin-bottom:14px; }
    .seg button { background:transparent; color:var(--muted); border:none; padding:9px; border-radius:8px; font-weight:700; cursor:pointer; font-size:13px; }
    .seg button.active { background:var(--s2); color:#fff; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; border:1px solid var(--border); background:var(--s2); color:#fff; padding:11px 16px; border-radius:10px; font-size:14px; font-weight:700; cursor:pointer; }
    .btn.primary { background:var(--mint); border-color:var(--mint); color:#0a0d12; width:100%; font-weight:800; }
    .btn.mint-out { background:#102527; border-color:rgba(29,233,182,.5); color:var(--mint); width:100%; }
    .btn.sm { padding:8px 14px; font-size:13px; }
    .photo-preview { width:160px; height:210px; border-radius:16px; object-fit:cover; background:var(--bg); border:1px solid var(--border); display:block; margin:14px auto; }
    .passport-img { width:100%; border-radius:24px; display:block; cursor:zoom-in; }
    .actions-row { display:flex; align-items:center; justify-content:space-between; gap:10px; margin:10px 0 18px; }
    .v-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(120px, 1fr)); gap:10px; margin:12px 0; }
    .v-card { background:#0d131d; border:1px solid var(--border); border-radius:14px; padding:14px 10px; text-align:center; cursor:pointer; color:#fff; }
    .v-card:hover { border-color:var(--mint); }
    .v-card img { width:84px; height:50px; object-fit:contain; display:block; margin:0 auto 8px; }
    .login-req { background:#162133; border:1px solid #3b82f6; border-radius:12px; padding:14px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
    .fullscreen { position:fixed; inset:0; background:rgba(0,0,0,.96); display:none; align-items:center; justify-content:center; padding:16px; z-index:999; cursor:zoom-out; }
    .fullscreen.show { display:flex; }
    .fullscreen img { max-width:100%; max-height:94vh; border-radius:20px; }
    .modal-bg { position:fixed; inset:0; background:rgba(0,0,0,.84); display:none; align-items:center; justify-content:center; padding:16px; z-index:900; }
    .modal-bg.show { display:flex; }
    .modal { width:100%; max-width:480px; background:var(--surface); border:1px solid rgba(29,233,182,.45); border-radius:18px; padding:22px; max-height:92vh; overflow-y:auto; }
    .hidden { display:none !important; }
    .err { color:#f87171; font-size:13px; margin-top:8px; font-weight:600; }
  </style>
</head>
<body>
  <div class="app">
    <div id="topbar" class="topbar hidden">
      <div class="coins">$ <span id="coinCount">0</span></div>
      <div id="serverHint" class="server-hint">${cleanAddr}</div>
    </div>

    <div id="offlineBanner" class="banner offline">Немає зв'язку з Wi-Fi</div>
    <div id="statusBanner" class="banner info"></div>
    <div id="loginReqContainer"></div>
    <div id="finesContainer"></div>
    <div id="photoWarnContainer"></div>

    <!-- Крок 1: Створення або вхід за паролем -->
    <div id="step1" class="card hidden">
      <div class="seg">
        <button id="modeCreateBtn" type="button" class="active">Створити паспорт</button>
        <button id="modeLoginBtn" type="button">Увійти за паролем</button>
      </div>

      <div id="createFields">
        <h1>Створення паспорта</h1>
        <p class="sub">За створення нараховується +30 $.</p>
        <label for="firstName">Ім'я</label>
        <input id="firstName" type="text" />
        <label for="lastName">Прізвище</label>
        <input id="lastName" type="text" />
        <label for="createPass">Пароль</label>
        <input id="createPass" type="text" />
        <label for="birthText">Дата народження (через крапку, пробіл, кому чи без роздільників) або вік числом</label>
        <input id="birthText" type="text" inputmode="numeric" />
        <label for="desiredId">Бажаний ID (від 11, необов'язково)</label>
        <input id="desiredId" type="number" min="11" />
        <div id="desiredIdConflict" class="hidden" style="margin-top:10px; padding:12px; border-radius:12px; background:#261a10; border:1px solid rgba(245,158,11,0.55);">
          <div style="font-size:13px; font-weight:700; color:#fde68a; margin-bottom:4px;">Це ID зайнято. Вибрати найближчий або змінити?</div>
          <div id="desiredIdNearestText" style="font-size:12px; color:#cbd5e1; font-family:monospace; margin-bottom:10px;"></div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button id="useNearestIdBtn" type="button" class="btn primary" style="padding:9px 10px; font-size:13px;">Вибрати найближчий</button>
            <button id="changeIdBtn" type="button" class="btn" style="padding:9px 10px; font-size:13px;">Змінити</button>
          </div>
        </div>
      </div>

      <div id="loginFields" class="hidden">
        <h1>Вхід за паролем</h1>
        <p class="sub">Введіть свій пароль та натисніть «Далі», щоб одразу увійти в акаунт.</p>
        <label for="loginPass">Пароль</label>
        <input id="loginPass" type="text" />
      </div>

      <div id="step1Error" class="err"></div>
      <div style="margin-top:18px;">
        <button id="nextBtn" class="btn primary" type="button">Далі</button>
      </div>
    </div>

    <!-- Очікування дозволу входу -->
    <div id="waitingLogin" class="card hidden" style="text-align:center; padding:36px 20px;">
      <h1>Очікуйте підтвердження</h1>
      <p class="sub">Натисніть галочку на основному пристрої.</p>
      <button id="cancelWaitBtn" class="btn sm" type="button">Скасувати</button>
    </div>

    <!-- Крок 2: Фото -->
    <div id="step2" class="card hidden">
      <h1>Фото для паспорта</h1>
      <p class="sub">Спільне фото для паспорта та водійських прав.</p>
      <img id="onboardingPhotoPreview" class="photo-preview hidden" alt="Фото" />
      <div style="text-align:center; margin:14px 0;">
        <label class="btn" for="photoFileInput" style="display:inline-flex; margin:0; color:#fff; cursor:pointer;">Вставити фото</label>
        <input id="photoFileInput" type="file" accept="image/*" class="hidden" />
      </div>
      <div id="step2Error" class="err"></div>
      <div style="display:flex; gap:10px; margin-top:20px;">
        <button id="backBtn" class="btn" type="button">Назад</button>
        <button id="finishBtn" class="btn primary" type="button">Завершити</button>
      </div>
    </div>

    <!-- Головний екран -->
    <div id="mainScreen" class="hidden">
      <div id="blockedAlert" class="banner offline">Паспорт заблоковано адміністратором.</div>
      <img id="passportImg" class="passport-img" alt="Цифровий паспорт" />
      <div class="actions-row">
        <button id="downloadPassportBtn" class="btn sm" type="button">Завантажити фото</button>
        <button id="syncNowBtn" class="btn sm" type="button">Оновити</button>
      </div>
      <div id="licenseBox"></div>
    </div>
  </div>

  <div id="fullscreenOverlay" class="fullscreen"><img id="fullscreenImg" alt="Повний екран" /></div>
  <input id="replacePhotoInput" type="file" accept="image/*" class="hidden" />

  <!-- Модалка водійських прав -->
  <div id="licenseModal" class="modal-bg">
    <div class="modal">
      <h1 style="margin-bottom:4px;">Водійські права</h1>
      <p class="sub" id="licSub">Оберіть транспорт за картинкою.</p>
      <div id="licPickStep" class="v-grid"></div>
      <div id="licConfirmStep" class="hidden">
        <div style="text-align:center; background:#0d131d; border:1px solid rgba(29,233,182,.45); border-radius:14px; padding:16px; margin:10px 0;">
          <img id="licChosenImg" style="width:120px; height:70px; object-fit:contain;" alt="Транспорт" />
          <div id="licChosenName" style="font-size:18px; font-weight:800; margin-top:8px;"></div>
        </div>
        <label for="licHolderName">Ім'я для водійського посвідчення</label>
        <input id="licHolderName" type="text" />
        <div style="display:flex; gap:10px; margin-top:16px;">
          <button id="licBackBtn" class="btn" type="button">Назад</button>
          <button id="licSubmitBtn" class="btn primary" type="button">Підтвердити</button>
        </div>
      </div>
      <div style="margin-top:12px; text-align:right;">
        <button id="licCloseBtn" class="btn sm" type="button">Закрити</button>
      </div>
    </div>
  </div>

  <script>
    const DEFAULT_SERVER_URL = "http://${cleanAddr}";
    const IS_WEB_ORIGIN = location.protocol === "http:" || location.protocol === "https:";
    const SERVER_URL = IS_WEB_ORIGIN ? location.origin : DEFAULT_SERVER_URL;
    const STORAGE_KEY = "local_digital_passport_v2";
    const MIN_ID = 11;
    const MAX_DRIVER_LICENSES = 3;
    const serverHintEl = document.getElementById("serverHint");
    if (serverHintEl) serverHintEl.textContent = IS_WEB_ORIGIN ? location.host : "${cleanAddr}";

    const VEHICLES = [
      { id:"bicycle", label:"Велосипед", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="28" cy="48" r="16" stroke="#1DE9B6" stroke-width="4"/><circle cx="92" cy="48" r="16" stroke="#1DE9B6" stroke-width="4"/><path d="M28 48L48 22H74L92 48M48 22L60 48H28M60 48L79 26M68 20H82M42 18H54" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
      { id:"scooter", label:"Самокат", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="28" cy="52" r="11" stroke="#1DE9B6" stroke-width="4"/><circle cx="92" cy="52" r="11" stroke="#1DE9B6" stroke-width="4"/><path d="M39 52H79L85 18H72M85 18L92 52" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
      { id:"motorcycle", label:"Мотоцикл", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="27" cy="48" r="15" stroke="#1DE9B6" stroke-width="4"/><circle cx="93" cy="48" r="15" stroke="#1DE9B6" stroke-width="4"/><path d="M27 48L44 30H64L78 22L93 48M44 30L56 44H74L84 32" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
      { id:"car", label:"Машина", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><path d="M16 44L24 28C26 24 30 21 35 21H78C83 21 88 24 91 29L102 44V52H16V44Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5"/><circle cx="34" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/><circle cx="88" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/></svg>' },
      { id:"minibus", label:"Мікроавтобус", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><path d="M14 20C14 17 17 14 20 14H86C91 14 95 17 98 22L108 38V52H14V20Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5"/><circle cx="33" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/><circle cx="88" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/></svg>' }
    ];
    function vUrl(id) {
      const v = VEHICLES.find(x => x.id === id) || VEHICLES[0];
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(v.svg);
    }

    function getLicenses(obj) {
      if (!obj) return [];
      const raw = Array.isArray(obj.driverLicenses)
        ? obj.driverLicenses
        : (obj.driverLicense ? [obj.driverLicense] : []);
      const seen = new Set();
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        const item = raw[i];
        if (!item || !item.vehicleType) continue;
        if (seen.has(item.vehicleType)) continue;
        seen.add(item.vehicleType);
        out.push(item);
        if (out.length >= MAX_DRIVER_LICENSES) break;
      }
      return out;
    }

    let state = loadState();
    let authMode = "create";
    let draft = {};
    let chosenVehicle = null;
    let pendingNearestId = null;
    let syncInFlight = false;
    let syncQueued = false;
    let isRecovering = false;
    let userStartedForm = false;
    const DEVICE_KEY_STORAGE = "passport_device_key_v1";

    function readCookieValue(name) {
      try {
        const parts = document.cookie ? document.cookie.split(";") : [];
        for (let i = 0; i < parts.length; i++) {
          const kv = parts[i].trim();
          if (kv.indexOf(name + "=") === 0) return kv.slice(name.length + 1);
        }
      } catch(e) {}
      return "";
    }
    function writeDeviceKeyCookie(val) {
      try {
        document.cookie = "pp_dk=" + val + "; max-age=315360000; path=/; SameSite=Lax";
      } catch(e) {}
    }
    function getOrCreateDeviceKey() {
      let dk = "";
      try { dk = localStorage.getItem(DEVICE_KEY_STORAGE) || ""; } catch(e) {}
      if (!dk || dk.length < 16) {
        dk = readCookieValue("pp_dk");
      }
      if (!dk || dk.length < 16) {
        try {
          if (window.crypto && crypto.getRandomValues) {
            const b = new Uint8Array(24);
            crypto.getRandomValues(b);
            dk = "dk_" + Array.from(b, x => x.toString(16).padStart(2,"0")).join("");
          }
        } catch(e) {}
        if (!dk || dk.length < 16) {
          dk = "dk_" + genSecret() + "_" + Date.now().toString(16) + Math.random().toString(16).slice(2, 10);
        }
      }
      try { localStorage.setItem(DEVICE_KEY_STORAGE, dk); } catch(e) {}
      writeDeviceKeyCookie(dk);
      return dk;
    }
    const DEVICE_KEY = getOrCreateDeviceKey();

    function emptyState() {
      return { passport:null, driverLicense:null, driverLicenses:[], licenseCooldown:null, isBlocked:false, balance:0, pendingFines:[], photoWarningAll:false, loginRequests:[], waitingLogin:null, pendingCreate:false };
    }
    function loadState() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
        if (
          parsed &&
          (parsed.pendingDelete ||
            parsed.deleted ||
            parsed.isDeleted ||
            parsed.status === "deleted" ||
            (parsed.passport && (parsed.passport.pendingDelete || parsed.passport.deleted || parsed.passport.isDeleted)))
        ) {
          try { localStorage.removeItem(STORAGE_KEY); } catch(e) {}
          return emptyState();
        }
        const st = Object.assign(emptyState(), parsed || {});
        st.driverLicenses = getLicenses(st);
        const appFirst = st.driverLicenses.find(x => x.status === "approved");
        st.driverLicense = appFirst || st.driverLicenses[0] || null;
        st.waitingLogin = null;
        return st;
      } catch(e) { return emptyState(); }
    }
    function saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch(e) {
        try {
          if (state.passport) {
            const slim = Object.assign({}, state, {
              passport: Object.assign({}, state.passport, { photoDataUrl: "" })
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
          }
        } catch(e2) {
          // ігноруємо помилку квоти; прихований ключ пристрою все одно збережено окремо
        }
      }
      try { localStorage.setItem(DEVICE_KEY_STORAGE, DEVICE_KEY); } catch(e) {}
      writeDeviceKeyCookie(DEVICE_KEY);
    }
    function genSecret() {
      try {
        if (window.crypto && crypto.getRandomValues) {
          const b = new Uint8Array(12);
          crypto.getRandomValues(b);
          return Array.from(b, x => x.toString(16).padStart(2,"0")).join("");
        }
      } catch(e) {}
      return "s" + Date.now().toString(16) + Math.random().toString(16).slice(2, 14);
    }
    function compressImageFile(file, cb) {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 520, maxH = 680;
          let w = img.naturalWidth || img.width || maxW;
          let h = img.naturalHeight || img.height || maxH;
          const scale = Math.min(1, maxW / w, maxH / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#0f1420";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          try {
            cb(c.toDataURL("image/jpeg", 0.78));
          } catch(err) {
            cb(r.result);
          }
        };
        img.onerror = () => cb(r.result);
        img.src = r.result;
      };
      r.readAsDataURL(file);
    }

    function parseBirth(raw) {
      const s = (raw || "").trim();
      if (!s) return null;
      const nowY = new Date().getFullYear();
      if (/^\\d+$/.test(s)) {
        if (s.length <= 3) { const a = Number(s); return (a >= 1 && a <= 120) ? { mode:"age", birthDate:"", baseAge:a } : null; }
        if (s.length === 8) { const d=+s.slice(0,2), m=+s.slice(2,4), y=+s.slice(4,8); if(m>=1&&m<=12&&d>=1&&d<=31&&y>=1900&&y<=nowY) return { mode:"date", birthDate:y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0"), baseAge:null }; }
        if (s.length === 6) { const m=+s.slice(0,2), y=+s.slice(2,6); if(m>=1&&m<=12&&y>=1900&&y<=nowY) return { mode:"date", birthDate:y+"-"+String(m).padStart(2,"0"), baseAge:null }; }
        return null;
      }
      const parts = s.split(/[\\s.,/-]+/).filter(Boolean);
      if (parts.length === 3 && parts.every(p => /^\\d+$/.test(p))) {
        let d=+parts[0], m=+parts[1], y=+parts[2];
        if (parts[0].length === 4) { y=+parts[0]; m=+parts[1]; d=+parts[2]; }
        if (m>=1&&m<=12&&d>=1&&d<=31&&y>=1900&&y<=nowY) return { mode:"date", birthDate:y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0"), baseAge:null };
      }
      if (parts.length === 2 && parts.every(p => /^\\d+$/.test(p))) {
        const m=+parts[0], y=+parts[1];
        if (m>=1&&m<=12&&y>=1900&&y<=nowY) return { mode:"date", birthDate:y+"-"+String(m).padStart(2,"0"), baseAge:null };
      }
      return null;
    }

    function calcAge(p) {
      const now = new Date();
      if (p.birthMode === "age") return Number(p.baseAge) + Math.max(0, now.getFullYear() - Number(p.createdYear));
      const parts = (p.birthDate || "").split("-").map(Number);
      if (!parts[0]) return 0;
      let a = now.getFullYear() - parts[0];
      if ((now.getMonth()+1) < (parts[1]||1) || ((now.getMonth()+1) === (parts[1]||1) && now.getDate() < (parts[2]||1))) a--;
      return Math.max(0, a);
    }

    function fmtBirth(p) {
      if (p.birthMode === "age") return "Записано у " + p.createdYear + " р.";
      const parts = (p.birthDate||"").split("-");
      return parts.length === 3 ? parts[2]+"."+parts[1]+"."+parts[0] : (parts.length === 2 ? parts[1]+"."+parts[0] : p.birthDate);
    }

    function fmtCountdown(ms) {
      const s = Math.max(0, Math.floor(ms/1000));
      const d = Math.floor(s/86400), h = Math.floor((s%86400)/3600), m = Math.floor((s%3600)/60), sec = s%60;
      const p2 = x => String(x).padStart(2,"0");
      return d > 0 ? d+" дн "+p2(h)+":"+p2(m)+":"+p2(sec) : p2(h)+":"+p2(m)+":"+p2(sec);
    }

    function roundRect(ctx,x,y,w,h,r) {
      ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
    }
    function loadImg(src) { return new Promise(res => { if(!src) return res(null); const i=new Image(); i.onload=()=>res(i); i.onerror=()=>res(null); i.src=src; }); }
    function drawCover(ctx,img,x,y,w,h) {
      const ir=img.width/img.height, br=w/h; let sx=0,sy=0,sw=img.width,sh=img.height;
      if(ir>br){sw=img.height*br; sx=(img.width-sw)/2;} else {sh=img.width/br; sy=(img.height-sh)/2;}
      ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
    }

    async function renderCombinedCard() {
      const p = state.passport; if (!p) return "";
      const approvedLic = getLicenses(state).filter(x => x.status === "approved").slice(0, MAX_DRIVER_LICENSES);
      const hasDL = approvedLic.length > 0;
      const compact = approvedLic.length >= 2;
      const rowH = compact ? 128 : 190;
      const blocked = !!state.isBlocked;
      const W = 920;
      const H = hasDL ? (compact ? (758 + 48 + approvedLic.length * rowH + 34) : 1020) : 920;
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const ctx = c.getContext("2d");
      const border = blocked ? "#ef4444" : (state.photoWarningAll ? "#f97316" : "#1de9b6");

      roundRect(ctx,0,0,W,H,42); ctx.fillStyle="#0f1420"; ctx.fill();
      roundRect(ctx,4,4,W-8,H-8,40); ctx.strokeStyle=border; ctx.lineWidth=7; ctx.stroke();
      ctx.fillStyle=border; ctx.font="700 32px monospace";
      ctx.fillText(hasDL ? "DIGITAL PASSPORT / DRIVER LICENSE" : "DIGITAL PASSPORT", 54, 96);

      ctx.setLineDash([12,10]); ctx.strokeStyle="rgba(29,233,182,.35)"; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.moveTo(54,136); ctx.lineTo(W-54,136); ctx.stroke(); ctx.setLineDash([]);

      // Photo (NEVER blurred)
      ctx.save(); roundRect(ctx,58,186,310,408,26); ctx.fillStyle="#182032"; ctx.fill(); ctx.clip();
      const img = await loadImg(p.photoDataUrl);
      if (img) drawCover(ctx,img,58,186,310,408);
      ctx.restore();

      // Name & Age (NEVER blurred)
      const tx = 418;
      ctx.fillStyle="#8b97ad"; ctx.font="600 22px monospace"; ctx.fillText("ІМ'Я ГРОМАДЯНИНА", tx, 236);
      ctx.fillStyle="#f8fafc"; ctx.font="700 42px system-ui, sans-serif";
      ctx.fillText((p.firstName+" "+p.lastName).trim(), tx, 290);
      ctx.fillStyle="#8b97ad"; ctx.font="600 22px monospace"; ctx.fillText("ПОВНИЙ ВІК", tx, 376);
      const age = calcAge(p);
      ctx.fillStyle="#fff"; ctx.font="800 72px system-ui, sans-serif"; ctx.fillText(String(age), tx, 446);
      const aw = ctx.measureText(String(age)).width;
      ctx.fillStyle=border; ctx.font="700 32px system-ui, sans-serif"; ctx.fillText("років", tx+aw+14, 440);

      // Blurred data when blocked
      ctx.save();
      if (blocked) ctx.filter = "blur(12px)";
      ctx.fillStyle="#8b97ad"; ctx.font="600 20px monospace"; ctx.fillText("ДАТА НАРОДЖЕННЯ", tx, 514);
      ctx.fillStyle="#e2e8f0"; ctx.font="700 32px monospace"; ctx.fillText(fmtBirth(p), tx, 558);

      const bottomY = hasDL ? 696 : H-96;
      ctx.textAlign="right";
      ctx.fillStyle="#8b97ad"; ctx.font="600 20px monospace"; ctx.fillText("ID", W-58, bottomY-20);
      ctx.fillStyle="#fff"; ctx.font="800 58px monospace"; ctx.fillText(String(p.id), W-58, bottomY+32);
      ctx.textAlign="left";
      ctx.restore();

      if (hasDL) {
        const sy = 758;
        ctx.setLineDash([12,10]); ctx.strokeStyle="rgba(29,233,182,.5)"; ctx.lineWidth=2.5;
        ctx.beginPath(); ctx.moveTo(54,sy); ctx.lineTo(W-54,sy); ctx.stroke(); ctx.setLineDash([]);
        ctx.save();
        if (blocked) ctx.filter = "blur(12px)";
        if (compact) {
          ctx.fillStyle=border; ctx.font="700 21px monospace";
          ctx.fillText("ВОДІЙСЬКІ ПРАВА (" + approvedLic.length + "/" + MAX_DRIVER_LICENSES + ")", 58, sy+32);
          for (let i = 0; i < approvedLic.length; i++) {
            const dl = approvedLic[i];
            const ry = sy + 48 + i * rowH;
            roundRect(ctx,58,ry,W-116,112,20); ctx.fillStyle="#141c2b"; ctx.fill();
            ctx.strokeStyle="rgba(29,233,182,.35)"; ctx.lineWidth=2; ctx.stroke();
            roundRect(ctx,74,ry+14,132,84,14); ctx.fillStyle="#0d131d"; ctx.fill();
            const vImg = await loadImg(vUrl(dl.vehicleType));
            if (vImg) ctx.drawImage(vImg, 84, ry+22, 112, 68);
            ctx.fillStyle="#fff"; ctx.font="800 32px system-ui, sans-serif";
            ctx.fillText(dl.vehicleLabel || "", 230, ry+52);
            ctx.fillStyle="#94a3b8"; ctx.font="600 21px system-ui, sans-serif";
            ctx.fillText(dl.holderName || "", 230, ry+86);
            ctx.textAlign="right";
            ctx.fillStyle="#8b97ad"; ctx.font="600 16px monospace"; ctx.fillText("ID ПРАВ", W-82, ry+42);
            ctx.fillStyle=border; ctx.font="800 36px monospace"; ctx.fillText(dl.licenseId || "", W-82, ry+82);
            ctx.textAlign="left";
          }
        } else {
          const dl = approvedLic[0];
          roundRect(ctx,58,sy+38,190,148,22); ctx.fillStyle="#141c2b"; ctx.fill();
          ctx.strokeStyle="rgba(29,233,182,.45)"; ctx.lineWidth=2.5; ctx.stroke();
          const vImg = await loadImg(vUrl(dl.vehicleType));
          if (vImg) ctx.drawImage(vImg, 76, sy+64, 154, 96);
          ctx.fillStyle=border; ctx.font="700 22px monospace"; ctx.fillText("ВОДІЙСЬКІ ПРАВА", 282, sy+66);
          ctx.fillStyle="#fff"; ctx.font="800 38px system-ui, sans-serif"; ctx.fillText(dl.vehicleLabel || "", 282, sy+116);
          ctx.fillStyle="#94a3b8"; ctx.font="600 22px system-ui, sans-serif"; ctx.fillText(dl.holderName || "", 282, sy+160);
          ctx.textAlign="right";
          ctx.fillStyle="#8b97ad"; ctx.font="600 18px monospace"; ctx.fillText("ID ПРАВ", W-58, sy+94);
          ctx.fillStyle=border; ctx.font="800 44px monospace"; ctx.fillText(dl.licenseId || "", W-58, sy+146);
          ctx.textAlign="left";
        }
        ctx.restore();
      }

      if (blocked) {
        const cx=W/2, cy=H*0.68;
        ctx.strokeStyle="#ef4444"; ctx.lineWidth=18; ctx.beginPath(); ctx.arc(cx,cy-34,42,Math.PI,0,false); ctx.stroke();
        roundRect(ctx,cx-64,cy-28,128,102,22); ctx.fillStyle="#dc2626"; ctx.fill();
        ctx.fillStyle="#0f1420"; ctx.beginPath(); ctx.arc(cx,cy+14,14,0,Math.PI*2); ctx.fill();
        ctx.textAlign="center"; ctx.fillStyle="#fca5a5"; ctx.font="800 32px monospace"; ctx.fillText("ЗАБЛОКОВАНО", cx, cy+124); ctx.textAlign="left";
      }

      return c.toDataURL("image/png");
    }

    function showBanner(id, text, show) { const el=document.getElementById(id); el.textContent=text; el.classList.toggle("show", !!show); }

    async function tryRecoverByDeviceKey() {
      if (state.passport || isRecovering || userStartedForm || !navigator.onLine) return;
      const step2El = document.getElementById("step2");
      if (step2El && !step2El.classList.contains("hidden")) return;
      isRecovering = true;
      try {
        const r = await fetch(SERVER_URL + "/api/device_lookup", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body: JSON.stringify({ deviceKey: DEVICE_KEY })
        });
        if (!r.ok) return;
        const d = await r.json();
        showBanner("offlineBanner", "", false);
        if (d.found && d.record && d.record.passport) {
          state.passport = d.record.passport;
          state.driverLicenses = getLicenses(d.record);
          state.driverLicense = state.driverLicenses.find(x => x.status === "approved") || state.driverLicenses[0] || null;
          state.licenseCooldown = d.record.licenseCooldown || null;
          state.isBlocked = !!d.record.isBlocked;
          state.balance = d.record.balance || 0;
          state.pendingFines = d.record.pendingFines || [];
          state.photoWarningAll = !!d.record.photoWarningAll;
          state.loginRequests = [];
          state.waitingLogin = null;
          state.pendingCreate = false;
          showBanner("statusBanner", "", false);
          saveState();
          renderUI();
        }
      } catch(e) {
        // тихо ігноруємо тимчасовий офлайн
      } finally {
        isRecovering = false;
      }
    }

    async function syncWithServer() {
      if (!navigator.onLine) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); return; }
      if (syncInFlight) { syncQueued = true; return; }
      syncInFlight = true;
      try {
        // Poll waiting login approval
        if (!state.passport && state.waitingLogin) {
          try {
            const r = await fetch(SERVER_URL + "/api/login_status", {
              method:"POST", headers:{"Content-Type":"application/json"},
              body: JSON.stringify(state.waitingLogin)
            });
            const d = await r.json();
            showBanner("offlineBanner", "", false);
            if (d.status === "approved" && d.record) {
              state.passport = d.record.passport;
              state.driverLicenses = getLicenses(d.record);
              state.driverLicense = state.driverLicenses.find(x => x.status === "approved") || state.driverLicenses[0] || null;
              state.licenseCooldown = d.record.licenseCooldown;
              state.isBlocked = !!d.record.isBlocked;
              state.balance = d.record.balance;
              state.pendingFines = d.record.pendingFines || [];
              state.waitingLogin = null;
              saveState(); renderUI();
            } else if (d.status === "rejected") {
              state.waitingLogin = null; saveState();
              showBanner("statusBanner", "Вхід відхилено основним пристроєм.", true); renderUI();
            }
          } catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); }
          return;
        }

        if (!state.passport) {
          await tryRecoverByDeviceKey();
          return;
        }

        for (let i=0; i<60; i++) {
          try {
            const res = await fetch(SERVER_URL + "/api/sync", {
              method:"POST", headers:{"Content-Type":"application/json"},
              body: JSON.stringify({
                id: state.passport.id,
                desiredId: state.pendingCreate ? (state.desiredId || null) : null,
                clientSecret: state.passport.clientSecret,
                deviceKey: DEVICE_KEY,
                isCreate: !!state.pendingCreate,
                passport: state.passport
              })
            });
            if (!res.ok) throw new Error("err");
            const data = await res.json();
            showBanner("offlineBanner", "", false);
            if (data.status === "collision") { state.passport.id++; saveState(); continue; }
            if (data.status === "password_taken") {
              state.pendingCreate = false;
              try { localStorage.removeItem(STORAGE_KEY); } catch(e) {}
              state = emptyState();
              showBanner("statusBanner", "Цей пароль вже існує. Увійдіть за паролем або оберіть інший для створення.", true);
              renderUI(); return;
            }
            if (data.status === "delete") {
              try { localStorage.removeItem(STORAGE_KEY); } catch(e) {}
              state = emptyState();
              userStartedForm = false;
              showBanner("statusBanner", "", false);
              renderUI(); return;
            }
            state.pendingCreate = false;
            state.desiredId = null;
            if (data.passport) {
              const keepPhoto = state.passport.photoDataUrl || "";
              state.passport = Object.assign({}, data.passport);
              if (!state.passport.photoDataUrl && keepPhoto) state.passport.photoDataUrl = keepPhoto;
            } else if (data.assignedId) {
              state.passport.id = data.assignedId;
            }
            state.balance = data.balance;
            state.pendingFines = data.pendingFines || [];
            state.photoWarningAll = !!data.photoWarningAll;
            state.isBlocked = !!data.isBlocked;
            state.driverLicenses = getLicenses(data);
            state.driverLicense = state.driverLicenses.find(x => x.status === "approved") || state.driverLicenses[0] || null;
            state.licenseCooldown = data.licenseCooldown || null;
            state.loginRequests = [];
            state.waitingLogin = null;
            showBanner("statusBanner", "", false);
            saveState(); renderUI(); return;
          } catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); return; }
        }
      } finally {
        syncInFlight = false;
        if (syncQueued) {
          syncQueued = false;
          setTimeout(syncWithServer, 50);
        }
      }
    }

    async function renderUI() {
      const hasP = !!state.passport;
      document.getElementById("topbar").classList.toggle("hidden", !hasP);
      document.getElementById("step1").classList.toggle("hidden", hasP || !!state.waitingLogin);
      document.getElementById("waitingLogin").classList.toggle("hidden", !state.waitingLogin);
      document.getElementById("step2").classList.add("hidden");
      document.getElementById("mainScreen").classList.toggle("hidden", !hasP);
      if (!hasP) return;

      document.getElementById("coinCount").textContent = String(state.balance);
      document.getElementById("blockedAlert").classList.toggle("show", !!state.isBlocked);

      // Login requests on primary device
      const lrWrap = document.getElementById("loginReqContainer"); lrWrap.innerHTML = "";
      (state.loginRequests||[]).forEach(req => {
        const div = document.createElement("div"); div.className = "login-req";
        div.innerHTML = '<div style="font-size:13px;"><strong>Запит входу з іншого пристрою</strong></div>';
        const btns = document.createElement("div"); btns.style.display="flex"; btns.style.gap="8px";
        const ok = document.createElement("button"); ok.className="btn sm"; ok.style.background="#16a34a"; ok.textContent="✓";
        ok.onclick = async () => {
          try { await fetch(SERVER_URL+"/api/resolve_login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ id:state.passport.id, requestId:req.requestId, approve:true }) }); syncWithServer(); }
          catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); }
        };
        const no = document.createElement("button"); no.className="btn sm"; no.style.background="#dc2626"; no.textContent="✕";
        no.onclick = async () => {
          try { await fetch(SERVER_URL+"/api/resolve_login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ id:state.passport.id, requestId:req.requestId, approve:false }) }); syncWithServer(); }
          catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); }
        };
        btns.appendChild(ok); btns.appendChild(no); div.appendChild(btns); lrWrap.appendChild(div);
      });

      // Fines
      const fWrap = document.getElementById("finesContainer"); fWrap.innerHTML = "";
      (state.pendingFines||[]).forEach(f => {
        const b = document.createElement("button"); b.className = "big-btn fine";
        b.textContent = "Штраф: " + f.amount + " $" + (f.reason ? " · " + f.reason : "");
        b.onclick = async () => {
          try {
            const r = await fetch(SERVER_URL+"/api/pay_fine", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ id:state.passport.id, fineId:f.fineId, clientSecret:state.passport.clientSecret }) });
            const d = await r.json();
            if (!d.ok) { showBanner("statusBanner", d.error || "Недостатньо коштів", true); return; }
            syncWithServer();
          } catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); }
        };
        fWrap.appendChild(b);
      });

      // Photo warning
      const wWrap = document.getElementById("photoWarnContainer"); wWrap.innerHTML = "";
      if (state.photoWarningAll) {
        const b = document.createElement("button"); b.className="big-btn warn"; b.textContent="Змінити фото всюди";
        b.onclick = () => document.getElementById("replacePhotoInput").click();
        wWrap.appendChild(b);
      }

      const imgData = await renderCombinedCard();
      const pImg = document.getElementById("passportImg");
      pImg.src = imgData;
      pImg.onclick = () => { document.getElementById("fullscreenImg").src = imgData; document.getElementById("fullscreenOverlay").classList.add("show"); };
      document.getElementById("downloadPassportBtn").onclick = () => { const a=document.createElement("a"); a.href=imgData; a.download="passport_"+state.passport.id+".png"; a.click(); };

      // Driver licenses list / add button (up to 3) / cooldown timer
      const lBox = document.getElementById("licenseBox"); lBox.innerHTML = "";
      const allLic = getLicenses(state);
      allLic.forEach(dl => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;gap:12px;background:#12171f;border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:12px 14px;margin-bottom:10px;";
        const vImg = document.createElement("img");
        vImg.src = vUrl(dl.vehicleType);
        vImg.alt = dl.vehicleLabel || "";
        vImg.style.cssText = "width:54px;height:34px;object-fit:contain;flex-shrink:0;";
        const info = document.createElement("div");
        info.style.cssText = "flex:1;min-width:0;";
        const t = document.createElement("div");
        t.style.cssText = "font-size:14px;font-weight:700;color:#fff;";
        t.textContent = dl.vehicleLabel || "";
        const sub = document.createElement("div");
        sub.style.cssText = "font-size:12px;color:#8fa0b8;";
        sub.textContent = dl.holderName || "";
        info.appendChild(t);
        info.appendChild(sub);
        const badge = document.createElement("div");
        badge.style.cssText = dl.status === "approved"
          ? "font-size:12px;font-weight:700;color:#1de9b6;white-space:nowrap;"
          : "font-size:12px;font-weight:700;color:#fbbf24;white-space:nowrap;";
        badge.textContent = dl.status === "approved" ? ("ID " + (dl.licenseId || "")) : "Очікуйте";
        row.appendChild(vImg);
        row.appendChild(info);
        row.appendChild(badge);
        lBox.appendChild(row);
      });

      const until = state.licenseCooldown ? new Date(state.licenseCooldown.blockedUntil).getTime() : 0;
      const rem = until - Date.now();
      const hasPending = allLic.some(x => x.status === "pending");
      if (rem > 0) {
        const d = document.createElement("div"); d.className="banner show"; d.style.background="#261614"; d.style.border="1px solid #ea580c"; d.style.color="#fdba74";
        d.textContent = "Відхилено. Повторити через: " + fmtCountdown(rem);
        lBox.appendChild(d);
      } else if (hasPending) {
        const w = document.createElement("div"); w.className="banner show info";
        w.textContent = "Очікуйте відповіді адміністратора. Нові запити недоступні до рішення.";
        lBox.appendChild(w);
      } else if (allLic.length < MAX_DRIVER_LICENSES) {
        const btn = document.createElement("button"); btn.className="btn mint-out";
        btn.textContent = allLic.length > 0
          ? ("Додати водійські права (" + allLic.length + "/" + MAX_DRIVER_LICENSES + ")")
          : "Водійські права";
        btn.onclick = openLicenseModal;
        lBox.appendChild(btn);
      } else {
        const full = document.createElement("div");
        full.style.cssText = "text-align:center;font-size:13px;color:#8fa0b8;padding:8px 0;";
        full.textContent = "Максимум водійських прав (" + MAX_DRIVER_LICENSES + "/" + MAX_DRIVER_LICENSES + ")";
        lBox.appendChild(full);
      }
    }

    function openLicenseModal() {
      if (getLicenses(state).some(x => x.status === "pending")) return;
      chosenVehicle = null;
      const usedTypes = new Set(getLicenses(state).map(x => x.vehicleType));
      document.getElementById("licPickStep").classList.remove("hidden");
      document.getElementById("licConfirmStep").classList.add("hidden");
      document.getElementById("licHolderName").value = "";
      const licSub = document.getElementById("licSub");
      if (licSub) licSub.textContent = "Оберіть транспорт за картинкою (можна до " + MAX_DRIVER_LICENSES + " різних типів).";
      const grid = document.getElementById("licPickStep"); grid.innerHTML = "";
      VEHICLES.forEach(v => {
        const disabled = usedTypes.has(v.id);
        const c = document.createElement("button"); c.type="button"; c.className="v-card";
        c.disabled = disabled;
        if (disabled) { c.style.opacity = "0.4"; c.style.cursor = "not-allowed"; }
        const img = document.createElement("img"); img.src = vUrl(v.id); img.alt = v.label;
        const lbl = document.createElement("div"); lbl.style.fontWeight = "700";
        lbl.textContent = disabled ? (v.label + " ✓") : v.label;
        c.appendChild(img); c.appendChild(lbl);
        if (!disabled) {
          c.onclick = () => {
            chosenVehicle = v;
            document.getElementById("licChosenImg").src = vUrl(v.id);
            document.getElementById("licChosenName").textContent = v.label;
            document.getElementById("licPickStep").classList.add("hidden");
            document.getElementById("licConfirmStep").classList.remove("hidden");
          };
        }
        grid.appendChild(c);
      });
      document.getElementById("licenseModal").classList.add("show");
    }

    document.getElementById("licCloseBtn").onclick = () => document.getElementById("licenseModal").classList.remove("show");
    document.getElementById("licBackBtn").onclick = () => { document.getElementById("licConfirmStep").classList.add("hidden"); document.getElementById("licPickStep").classList.remove("hidden"); };
    document.getElementById("licSubmitBtn").onclick = async () => {
      if (!chosenVehicle || !state.passport) return;
      const holder = document.getElementById("licHolderName").value.trim() || (state.passport.firstName + " " + state.passport.lastName);
      try {
        const r = await fetch(SERVER_URL + "/api/license/request", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body: JSON.stringify({ id:state.passport.id, vehicleType:chosenVehicle.id, vehicleLabel:chosenVehicle.label, holderName:holder })
        });
        const d = await r.json().catch(() => ({}));
        document.getElementById("licenseModal").classList.remove("show");
        if (!r.ok || !d.ok) {
          showBanner("statusBanner", d.error || "Не вдалося подати заявку на права.", true);
          return;
        }
        showBanner("statusBanner", "", false);
        syncWithServer();
      } catch(e) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); }
    };

    document.getElementById("fullscreenOverlay").onclick = () => document.getElementById("fullscreenOverlay").classList.remove("show");
    document.getElementById("replacePhotoInput").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      compressImageFile(f, async (compressedUrl) => {
        state.passport.photoDataUrl = compressedUrl; state.photoWarningAll = false; saveState();
        try {
          await fetch(SERVER_URL + "/api/clear_photo_warning", {
            method:"POST", headers:{"Content-Type":"application/json"},
            body:JSON.stringify({ id:state.passport.id, photoDataUrl:compressedUrl })
          });
          syncWithServer();
        } catch(err) { showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true); renderUI(); }
      });
    };

    // Auth toggle
    function hideIdConflict() {
      pendingNearestId = null;
      const box = document.getElementById("desiredIdConflict");
      if (box) box.classList.add("hidden");
    }
    ["firstName","lastName","createPass","birthText","desiredId"].forEach(fid => {
      const fel = document.getElementById(fid);
      if (fel) fel.addEventListener("input", () => { userStartedForm = true; });
    });
    document.getElementById("desiredId").addEventListener("input", hideIdConflict);
    document.getElementById("useNearestIdBtn").onclick = () => {
      if (pendingNearestId !== null) {
        document.getElementById("desiredId").value = String(pendingNearestId);
        draft.desiredId = pendingNearestId;
        hideIdConflict();
        userStartedForm = true;
        document.getElementById("step1").classList.add("hidden");
        document.getElementById("step2").classList.remove("hidden");
      }
    };
    document.getElementById("changeIdBtn").onclick = () => {
      hideIdConflict();
      const elId = document.getElementById("desiredId");
      elId.focus();
      try { elId.select(); } catch(e) {}
    };

    document.getElementById("modeCreateBtn").onclick = () => { authMode="create"; hideIdConflict(); document.getElementById("modeCreateBtn").classList.add("active"); document.getElementById("modeLoginBtn").classList.remove("active"); document.getElementById("createFields").classList.remove("hidden"); document.getElementById("loginFields").classList.add("hidden"); document.getElementById("step1Error").textContent=""; };
    document.getElementById("modeLoginBtn").onclick = () => { authMode="login"; userStartedForm=false; hideIdConflict(); document.getElementById("modeLoginBtn").classList.add("active"); document.getElementById("modeCreateBtn").classList.remove("active"); document.getElementById("loginFields").classList.remove("hidden"); document.getElementById("createFields").classList.add("hidden"); document.getElementById("step1Error").textContent=""; };
    document.getElementById("cancelWaitBtn").onclick = () => { state.waitingLogin = null; saveState(); renderUI(); };

    document.getElementById("nextBtn").onclick = async () => {
      const errEl = document.getElementById("step1Error"); errEl.textContent = "";
      if (authMode === "login") {
        const pw = document.getElementById("loginPass").value.trim();
        if (!pw) { errEl.textContent = "Введіть пароль."; return; }
        try {
          const r = await fetch(SERVER_URL + "/api/login_request", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ password:pw, deviceKey:DEVICE_KEY }) });
          const d = await r.json();
          if (!d.ok) { errEl.textContent = d.error || "Пароль не знайдено."; return; }
          if (d.record) {
            state.passport = d.record.passport;
            state.driverLicenses = getLicenses(d.record);
            state.driverLicense = state.driverLicenses.find(x => x.status === "approved") || state.driverLicenses[0] || null;
            state.licenseCooldown = d.record.licenseCooldown || null;
            state.isBlocked = !!d.record.isBlocked;
            state.balance = d.record.balance || 0;
            state.pendingFines = d.record.pendingFines || [];
            state.photoWarningAll = !!d.record.photoWarningAll;
            state.loginRequests = [];
            state.waitingLogin = null;
            state.pendingCreate = false;
            showBanner("statusBanner", "", false);
            saveState(); renderUI(); syncWithServer(); return;
          }
          errEl.textContent = "Сервер не повернув паспорт. Оновіть server.py."; return;
        } catch(e) { errEl.textContent = "Немає зв'язку з сервером."; return; }
      }
      const fn = document.getElementById("firstName").value.trim();
      const ln = document.getElementById("lastName").value.trim();
      const pw = document.getElementById("createPass").value.trim();
      const bd = parseBirth(document.getElementById("birthText").value);
      if (!fn || !ln || !pw) { errEl.textContent = "Заповніть ім'я, прізвище та пароль."; return; }
      if (!bd) { errEl.textContent = "Некоректна дата народження або вік."; return; }
      const desiredRaw = document.getElementById("desiredId").value.trim();
      let desiredNum = null;
      if (desiredRaw) {
        const parsedId = Number(desiredRaw);
        if (!Number.isInteger(parsedId) || parsedId < MIN_ID) {
          errEl.textContent = "Бажаний ID має бути цілим числом від 11.";
          return;
        }
        desiredNum = parsedId;
      }
      try {
        const chk = await fetch(SERVER_URL + "/api/check_password", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body: JSON.stringify({ password: pw })
        });
        if (chk.ok) {
          const cd = await chk.json();
          if (cd.taken) {
            errEl.textContent = "Такий пароль вже існує. Придумайте інший пароль або натисніть «Увійти за паролем».";
            return;
          }
        }
      } catch(e) {
        // якщо сервер тимчасово офлайн, дозволяємо продовжити
      }
      draft = { firstName:fn, lastName:ln, password:pw, birthMode:bd.mode, birthDate:bd.birthDate, baseAge:bd.baseAge, desiredId:desiredNum, photoDataUrl:"" };
      if (desiredNum !== null) {
        try {
          const idRes = await fetch(SERVER_URL + "/api/check_id", {
            method:"POST", headers:{"Content-Type":"application/json"},
            body: JSON.stringify({ desiredId: desiredNum })
          });
          if (idRes.ok) {
            const idData = await idRes.json();
            if (idData.ok && idData.available === false) {
              pendingNearestId = idData.nearestFreeId;
              document.getElementById("desiredIdNearestText").textContent = "Найближчий вільний ID: " + pendingNearestId;
              document.getElementById("desiredIdConflict").classList.remove("hidden");
              return;
            }
          }
        } catch(e) {
          // якщо офлайн, продовжуємо з бажаним ID
        }
      }
      hideIdConflict();
      document.getElementById("step1").classList.add("hidden");
      document.getElementById("step2").classList.remove("hidden");
    };
    document.getElementById("backBtn").onclick = () => { document.getElementById("step2").classList.add("hidden"); document.getElementById("step1").classList.remove("hidden"); };
    document.getElementById("photoFileInput").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return;
      compressImageFile(f, (compressedUrl) => {
        draft.photoDataUrl = compressedUrl;
        const pr = document.getElementById("onboardingPhotoPreview");
        pr.src = compressedUrl;
        pr.classList.remove("hidden");
      });
    };
    document.getElementById("finishBtn").onclick = () => {
      if (!draft.photoDataUrl) { document.getElementById("step2Error").textContent = "Вставте фото."; return; }
      document.getElementById("step2Error").textContent = "";
      state = emptyState();
      state.passport = {
        id: draft.desiredId || MIN_ID, clientSecret:genSecret(), password:draft.password,
        firstName:draft.firstName, lastName:draft.lastName,
        birthMode:draft.birthMode, birthDate:draft.birthDate, baseAge:draft.baseAge,
        createdYear:new Date().getFullYear(), createdAt:new Date().toISOString(),
        photoDataUrl:draft.photoDataUrl
      };
      state.balance = 30;
      state.desiredId = draft.desiredId || null;
      state.pendingCreate = true;
      state.waitingLogin = null;
      userStartedForm = false;
      showBanner("statusBanner", "", false);
      saveState(); renderUI(); syncWithServer();
    };
    document.getElementById("syncNowBtn").onclick = syncWithServer;
    window.addEventListener("online", syncWithServer);
    window.addEventListener("offline", () => showBanner("offlineBanner", "Немає зв'язку з Wi-Fi", true));

    // Заборона виділення та копіювання тексту
    document.addEventListener("copy", e => e.preventDefault());
    document.addEventListener("cut", e => e.preventDefault());
    document.addEventListener("dragstart", e => e.preventDefault());
    document.addEventListener("contextmenu", e => e.preventDefault());
    document.addEventListener("selectstart", e => { if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return; e.preventDefault(); });
    document.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && ["c","x","a"].includes(e.key.toLowerCase())) {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) { if (e.key.toLowerCase() !== "a") e.preventDefault(); return; }
        e.preventDefault();
      }
    });

    // Миттєве опитування кожні 3 секунди + оновлення таймера щосекунди
    renderUI();
    syncWithServer();
    setInterval(syncWithServer, 3000);
    setInterval(() => { if (state.licenseCooldown) renderUI(); }, 1000);
  </script>
</body>
</html>
`;
}

export function generatePythonServer(
  port = 8006,
  citizenPort = 8007,
  displayIp = '192.168.31.223'
): string {
  const cleanDisplayIp =
    displayIp.replace(/^https?:\/\//i, '').replace(/\/+$/, '').split(':')[0] ||
    '192.168.31.223';
  const embeddedPassportHtmlB64 = encodeUtf8Base64(
    generatePassportHtml(`${cleanDisplayIp}:${port}`)
  );
  return `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Локальний сервер цифрових паспортів + Адмін-панель + Веб-доступ для телефонів
Запуск: python server.py
Адмін-панель у Chrome: http://${cleanDisplayIp}:${port}
Паспорт (телефон/ПК): http://${cleanDisplayIp}:${citizenPort}
"""

import base64
import json
import os
import sys
import threading
import time
import uuid
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HOST = "0.0.0.0"
PORT = ${port}
CITIZEN_PORT = ${citizenPort}
DISPLAY_IP = "${cleanDisplayIp}"
MIN_ID = 11
INITIAL_BONUS = 30
MAX_DRIVER_LICENSES = 3
RECONCILE_INTERVAL_SEC = 30

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PASSPORT_HTML_FILE = os.path.join(BASE_DIR, "passport.html")
DATA_DIR = os.path.join(BASE_DIR, "passport_data")
PASSPORTS_DIR = os.path.join(DATA_DIR, "passports")
NOTIFS_FILE = os.path.join(DATA_DIR, "notifications.json")
LEDGER_FILE = os.path.join(DATA_DIR, "ledger.json")
META_FILE = os.path.join(DATA_DIR, "meta.json")
LOCK = threading.RLock()
EMBEDDED_PASSPORT_HTML_B64 = "${embeddedPassportHtmlB64}"
LEGACY_BLOCK_FILES = (
    "deleted_ids.json",
    "deleted.json",
    "tombstones.json",
    "blacklist.json",
    "blocked_ids.json",
    "removed.json",
)


def get_latest_passport_html():
    if os.path.isfile(PASSPORT_HTML_FILE):
        try:
            with open(PASSPORT_HTML_FILE, "r", encoding="utf-8") as f:
                content = f.read()
            if (
                'id="desiredIdConflict"' in content
                and "device_lookup" in content
                and "Сервер видалив паспорт" not in content
            ):
                return content
        except Exception:
            pass
    return base64.b64decode(EMBEDDED_PASSPORT_HTML_B64).decode("utf-8")


def is_deleted_record(rec):
    if not isinstance(rec, dict):
        return True
    if rec.get("pendingDelete") or rec.get("deleted") or rec.get("isDeleted"):
        return True
    if str(rec.get("status", "")).strip().lower() == "deleted":
        return True
    return False


def now_iso():
    return datetime.now().isoformat(timespec="seconds")


def log_error(message):
    sys.stderr.write(f"[ERROR {now_iso()}] {message}\\n")
    sys.stderr.flush()


def ensure_storage():
    os.makedirs(PASSPORTS_DIR, exist_ok=True)
    if not os.path.exists(NOTIFS_FILE):
        write_json(NOTIFS_FILE, [])
    if not os.path.exists(LEDGER_FILE):
        write_json(LEDGER_FILE, [])
    if not os.path.exists(META_FILE):
        write_json(META_FILE, {"nextLicenseSeq": 1})


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def read_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as exc:
        log_error(f"Помилка читання {os.path.basename(path)}: {exc}")
        return default


def find_smallest_free_id(used_ids, min_id=MIN_ID):
    used = set(used_ids)
    cand = min_id
    while cand in used:
        cand += 1
    return cand


def find_nearest_free_id(desired_id, used_ids, min_id=MIN_ID):
    used = set(used_ids)
    if desired_id is None or desired_id < min_id:
        return find_smallest_free_id(used, min_id)
    if desired_id not in used:
        return desired_id
    delta = 1
    while True:
        lower = desired_id - delta
        if lower >= min_id and lower not in used:
            return lower
        upper = desired_id + delta
        if upper not in used:
            return upper
        delta += 1


def get_licenses(rec):
    if not isinstance(rec, dict):
        return []
    raw = rec.get("driverLicenses")
    if isinstance(raw, list):
        source = raw
    elif isinstance(rec.get("driverLicense"), dict):
        source = [rec["driverLicense"]]
    else:
        source = []
    seen = set()
    out = []
    for item in source:
        if not isinstance(item, dict):
            continue
        vt = str(item.get("vehicleType", "")).strip()
        if not vt or vt in seen:
            continue
        seen.add(vt)
        out.append(item)
        if len(out) >= MAX_DRIVER_LICENSES:
            break
    return out


def sync_license_fields(rec):
    lics = get_licenses(rec)
    rec["driverLicenses"] = lics
    approved = [x for x in lics if x.get("status") == "approved"]
    rec["driverLicense"] = approved[0] if approved else (lics[0] if lics else None)
    return lics


def _safe_int(value, default=-1):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def get_device_keys(rec):
    if not isinstance(rec, dict):
        return []
    raw = rec.get("deviceKeys")
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    single = str(rec.get("deviceKey", "")).strip()
    return [single] if single else []


def attach_device_key(rec, dk, exclusive=False, all_recs=None):
    dk = str(dk or "").strip()
    if not dk or len(dk) < 8:
        return
    if exclusive and all_recs is not None:
        for other in all_recs:
            if other is rec:
                continue
            other_keys = get_device_keys(other)
            if dk in other_keys:
                other["deviceKeys"] = [k for k in other_keys if k != dk]
                other.pop("deviceKey", None)
                try:
                    pid = other.get("passport", {}).get("id")
                    if pid is not None:
                        write_json(user_file(pid), other)
                except Exception:
                    pass
    keys = get_device_keys(rec)
    if dk not in keys:
        keys.append(dk)
    rec["deviceKeys"] = keys[-10:]
    rec.pop("deviceKey", None)


def sanitize_public_record(rec):
    out = dict(rec)
    out.pop("deviceKeys", None)
    out.pop("deviceKey", None)
    return out


def cleanup_citizen_data(uid):
    try:
        uid_int = int(uid)
    except (TypeError, ValueError):
        return
    try:
        path = user_file(uid_int)
        if os.path.exists(path):
            os.remove(path)
    except OSError as exc:
        log_error(f"Помилка видалення паспорта {uid_int}: {exc}")
    notifs = read_json(NOTIFS_FILE, [])
    filtered_notifs = [n for n in notifs if _safe_int(n.get("citizenId")) != uid_int]
    if len(filtered_notifs) != len(notifs):
        write_json(NOTIFS_FILE, filtered_notifs)
    ledger = read_json(LEDGER_FILE, [])
    filtered_ledger = [t for t in ledger if _safe_int(t.get("citizenId")) != uid_int]
    if len(filtered_ledger) != len(ledger):
        write_json(LEDGER_FILE, filtered_ledger)


def reconcile_storage(cleanup_all_tmp=False):
    with LOCK:
        os.makedirs(PASSPORTS_DIR, exist_ok=True)
        now_ts = time.time()

        # 0. Прибрати старі файли блокування/видалених ID, якщо залишилися від попередніх версій
        for legacy_name in LEGACY_BLOCK_FILES:
            legacy_path = os.path.join(DATA_DIR, legacy_name)
            if os.path.isfile(legacy_path):
                try:
                    os.remove(legacy_path)
                except OSError:
                    pass

        # 1. Видалити завислі тимчасові файли *.tmp (усі на старті, або старші 60 с у фоні)
        for folder in (DATA_DIR, PASSPORTS_DIR):
            if not os.path.isdir(folder):
                continue
            for name in os.listdir(folder):
                if name.endswith(".tmp"):
                    fpath = os.path.join(folder, name)
                    try:
                        if os.path.isfile(fpath) and (cleanup_all_tmp or (now_ts - os.path.getmtime(fpath)) > 60):
                            os.remove(fpath)
                    except OSError:
                        pass

        # 2. Перевірити усі файли паспортів у папці: прибрати пошкоджені, порожні, несумісні або позначені на видалення
        active_ids = set()
        pending_lic_pairs = set()
        for name in list(os.listdir(PASSPORTS_DIR)):
            if not (name.startswith("passport_") and name.endswith(".json")):
                continue
            fpath = os.path.join(PASSPORTS_DIR, name)
            if not os.path.isfile(fpath):
                continue
            try:
                with open(fpath, "r", encoding="utf-8") as f:
                    rec = json.load(f)
            except Exception:
                try:
                    os.remove(fpath)
                except OSError:
                    pass
                continue
            if not isinstance(rec, dict) or not isinstance(rec.get("passport"), dict):
                try:
                    os.remove(fpath)
                except OSError:
                    pass
                continue
            p_obj = rec["passport"]
            pid = _safe_int(p_obj.get("id"), -1)
            raw_fname_id = name[len("passport_"):-len(".json")]
            fname_id = _safe_int(raw_fname_id, -1)
            has_identity = bool(
                str(p_obj.get("firstName", "")).strip()
                or str(p_obj.get("name", "")).strip()
                or str(p_obj.get("password", "")).strip()
            )
            if pid < 1 or not has_identity or is_deleted_record(rec) or (fname_id >= 1 and fname_id != pid):
                try:
                    os.remove(fpath)
                except OSError:
                    pass
                continue
            active_ids.add(pid)
            lics = get_licenses(rec)
            for item in lics:
                if item.get("status") == "pending" and item.get("vehicleType"):
                    pending_lic_pairs.add((pid, str(item.get("vehicleType"))))

        # 3. Очистити повідомлення для неіснуючих паспортів і застарілі pending-заявки
        notifs = read_json(NOTIFS_FILE, [])
        if isinstance(notifs, list):
            cleaned_notifs = []
            for n in notifs:
                if not isinstance(n, dict):
                    continue
                nid_cid = _safe_int(n.get("citizenId"), -1)
                if nid_cid not in active_ids:
                    continue
                if n.get("status") == "pending":
                    vt = str(n.get("vehicleType", "")).strip()
                    if vt and (nid_cid, vt) not in pending_lic_pairs:
                        continue
                cleaned_notifs.append(n)
            if len(cleaned_notifs) != len(notifs):
                write_json(NOTIFS_FILE, cleaned_notifs)

        # 4. Очистити журнал транзакцій для видалених паспортів
        ledger = read_json(LEDGER_FILE, [])
        if isinstance(ledger, list):
            cleaned_ledger = [
                t for t in ledger
                if isinstance(t, dict) and _safe_int(t.get("citizenId"), -1) in active_ids
            ]
            if len(cleaned_ledger) != len(ledger):
                write_json(LEDGER_FILE, cleaned_ledger)


def reconcile_loop():
    while True:
        time.sleep(RECONCILE_INTERVAL_SEC)
        try:
            reconcile_storage()
        except Exception as exc:
            log_error(f"Помилка перевірки даних: {exc}")


def user_file(uid):
    return os.path.join(PASSPORTS_DIR, f"passport_{int(uid)}.json")


def list_all_records():
    out = []
    if not os.path.isdir(PASSPORTS_DIR):
        return out
    for name in os.listdir(PASSPORTS_DIR):
        if name.startswith("passport_") and name.endswith(".json"):
            rec = read_json(os.path.join(PASSPORTS_DIR, name), None)
            if rec and isinstance(rec, dict) and rec.get("passport") and not is_deleted_record(rec):
                out.append(rec)
    out.sort(key=lambda r: int(r.get("passport", {}).get("id", 0)))
    return out


def calc_balance(rec):
    seen = set()
    total = 0
    for t in rec.get("transactions", []):
        tx_id = t.get("txId")
        if tx_id and tx_id in seen:
            continue
        if tx_id:
            seen.add(tx_id)
        try:
            total += int(t.get("amount", 0))
        except Exception:
            pass
    return total


def make_tx(citizen_id, tx_type, amount, label):
    return {
        "txId": f"{tx_type}_{uuid.uuid4().hex[:10].upper()}",
        "citizenId": int(citizen_id),
        "type": tx_type,
        "amount": int(amount),
        "label": str(label),
        "createdAt": now_iso(),
    }


def append_global_ledger(tx):
    ledger = read_json(LEDGER_FILE, [])
    if not any(x.get("txId") == tx.get("txId") for x in ledger):
        ledger.insert(0, tx)
        write_json(LEDGER_FILE, ledger[:5000])


ADMIN_HTML = r"""<!doctype html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Адмін-панель паспортів</title>
  <style>
    :root { --bg:#0a0d12; --surface:#12171f; --s2:#181f2a; --border:rgba(255,255,255,.1); --text:#e6edf5; --muted:#8fa0b8; --mint:#1de9b6; --green:#22c55e; --orange:#f97316; --red:#ef4444; }
    * { box-sizing:border-box; margin:0; padding:0; user-select:none; -webkit-user-select:none; -ms-user-select:none; -webkit-touch-callout:none; }
    body { background:var(--bg); color:var(--text); font-family:system-ui,-apple-system,sans-serif; padding:20px; min-height:100vh; }
    .top { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding-bottom:16px; border-bottom:1px solid var(--border); margin-bottom:20px; }
    .tabs { display:flex; gap:8px; }
    .tab { background:var(--surface); color:var(--muted); border:1px solid var(--border); padding:10px 18px; border-radius:10px; font-weight:700; cursor:pointer; }
    .tab.active { background:var(--mint); border-color:var(--mint); color:#0a0d12; }
    .search-box { max-width:520px; margin:60px auto 24px; background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:24px; }
    .search-box.collapsed { max-width:100%; margin:0 0 18px; padding:12px 16px; }
    .search-label, .field-label { display:block; font-size:13px; color:var(--muted); font-weight:600; margin-bottom:6px; }
    .search-row { display:flex; gap:10px; width:100%; align-items:center; }
    input[type="number"], input[type="text"] { width:100%; background:var(--bg); border:1px solid var(--border); color:#fff; padding:11px 14px; border-radius:10px; font-size:15px; }
    input:focus { outline:none; border-color:var(--mint); }
    .btn { background:var(--s2); color:#fff; border:1px solid var(--border); padding:10px 16px; border-radius:10px; font-weight:700; cursor:pointer; font-size:14px; }
    .btn:hover { filter:brightness(1.08); }
    .btn.primary { background:var(--mint); border-color:var(--mint); color:#0a0d12; }
    .btn.green { background:var(--green); border-color:var(--green); color:#052e16; }
    .btn.orange { background:var(--orange); border-color:var(--orange); color:#0a0d12; }
    .btn.red { background:var(--red); border-color:var(--red); color:#fff; }
    .btn.dollar { background:#10291c; border-color:#22c55e; color:#4ade80; font-size:18px; font-weight:800; padding:10px 18px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:16px; padding-bottom:96px; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:14px; cursor:pointer; transition:border-color .15s; }
    .card.selected { border-color:var(--mint); box-shadow:0 0 0 2px rgba(29,233,182,.35); }
    .card.blocked { border-color:var(--red); }
    .card-head { display:flex; gap:12px; align-items:center; }
    .thumb { width:68px; height:86px; border-radius:10px; object-fit:cover; background:var(--bg); flex-shrink:0; }
    .meta { font-size:13px; color:var(--muted); margin-top:4px; }
    .id-num { font-family:monospace; font-size:20px; font-weight:800; color:var(--mint); }
    .bal { color:#4ade80; font-weight:800; font-variant-numeric:tabular-nums; }
    .bottom-bar { position:fixed; right:20px; bottom:20px; display:flex; gap:8px; align-items:center; background:var(--surface); border:1px solid var(--border); padding:10px 14px; border-radius:14px; z-index:50; }
    .modal-bg { position:fixed; inset:0; background:rgba(0,0,0,.78); display:none; align-items:center; justify-content:center; padding:16px; z-index:100; }
    .modal-bg.show { display:flex; }
    .modal { width:100%; max-width:440px; background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:22px; max-height:90vh; overflow-y:auto; }
    .menu-btns { display:grid; gap:8px; margin-top:14px; }
    .notif-card { background:#0d131d; border:1px solid rgba(29,233,182,.4); border-radius:14px; padding:14px; margin-top:10px; }
    .toast { position:fixed; left:20px; bottom:20px; background:#142129; border:1px solid var(--mint); color:#e6edf5; padding:10px 16px; border-radius:10px; font-size:13px; font-weight:700; display:none; z-index:200; }
    .toast.show { display:block; }
    .err-msg { color:#f87171; font-size:13px; font-weight:600; margin-top:6px; }
    .dot-toggle { display:inline-flex; align-items:center; gap:7px; background:var(--surface); border:1px solid var(--border); padding:8px 12px; border-radius:10px; font-size:12px; font-weight:700; color:#cbd5e1; cursor:pointer; }
    .dot-toggle input { position:absolute; opacity:0; width:1px; height:1px; pointer-events:none; }
    .dot-circle { width:14px; height:14px; border-radius:50%; border:1.5px solid #64748b; background:var(--bg); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; transition:all .15s; }
    .dot-toggle input:checked + .dot-circle { background:var(--mint); border-color:var(--mint); }
    .dot-toggle input:checked + .dot-circle::after { content:""; width:6px; height:6px; border-radius:50%; background:#0a0d12; }
    .pw-line { font-family:monospace; font-size:12px; color:var(--mint); margin-top:4px; word-break:break-all; }
    .photo-preview-img { max-width:100%; max-height:62vh; border-radius:14px; object-fit:contain; background:var(--bg); display:block; margin:0 auto; }
    .hidden { display:none !important; }
  </style>
</head>
<body>
  <div class="top">
    <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
      <div style="font-size:20px; font-weight:800;">Адмін-панель</div>
      <div class="tabs">
        <button id="tabCheck" type="button" class="tab active">Екран перевірки</button>
        <button id="tabBrowse" type="button" class="tab">Екран перегляду</button>
      </div>
    </div>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      <label class="dot-toggle" title="Показати паролі акаунтів">
        <input id="showPassToggle" type="checkbox" />
        <span class="dot-circle"></span>
        <span>Паролі</span>
      </label>
      <button id="notifsBtn" type="button" class="btn">Повідомлення (<span id="notifCount">0</span>)</button>
    </div>
  </div>

  <div id="checkView">
    <div id="searchBox" class="search-box">
      <label class="search-label" for="searchId">ID паспорта (від 11)</label>
      <div class="search-row">
        <input id="searchId" type="number" min="11" style="flex:1;" />
        <button id="searchBtn" type="button" class="btn primary">Пошук</button>
        <button id="resetSearchBtn" type="button" class="btn hidden">Скинути</button>
      </div>
    </div>
    <div id="checkResult" style="max-width:760px; margin:0 auto;"></div>
  </div>

  <div id="browseView" class="hidden"><div id="cardsGrid" class="grid"></div></div>

  <div class="bottom-bar">
    <span id="selCount" style="font-size:13px; color:var(--muted);"></span>
    <button id="batchMoneyBtn" type="button" class="btn dollar hidden">$</button>
    <button id="selectAllBtn" type="button" class="btn">Виділити все</button>
  </div>

  <div id="actionModal" class="modal-bg">
    <div class="modal">
      <h2 id="modalTitle" style="font-size:18px; margin-bottom:4px;">Дії</h2>
      <div id="modalSub" class="meta" style="margin-bottom:10px;"></div>

      <!-- Головне меню -->
      <div id="modalMainMenu" class="menu-btns">
        <button id="actViewPhoto" type="button" class="btn">Переглянути паспорт</button>
        <button id="actBlock" type="button" class="btn red">Заблокувати</button>
        <button id="actOpenMoney" type="button" class="btn dollar">$</button>
        <button id="actWarn" type="button" class="btn orange">Попередити про зміну фото</button>
        <button id="actDelete" type="button" class="btn">Видалити паспорт</button>
        <button id="actClose" type="button" class="btn">Закрити</button>
      </div>

      <!-- Меню $ (вибір операції з грошима) -->
      <div id="modalMoneyMenu" class="menu-btns hidden">
        <button id="moneyChoiceSalary" type="button" class="btn green">Зарплата (+ $)</button>
        <button id="moneyChoiceFine" type="button" class="btn red">Штраф (- $)</button>
        <button id="moneyChoiceBonus" type="button" class="btn primary">Бонус / Нарахування (+ $)</button>
        <button id="moneyBackToMain" type="button" class="btn">Назад</button>
      </div>

      <!-- Форма вводу суми -->
      <div id="modalMoneyForm" class="hidden" style="margin-top:12px;">
        <div id="moneyFormTitle" style="font-weight:800; font-size:15px; margin-bottom:10px;"></div>
        <div style="margin-bottom:10px;">
          <label class="field-label" for="moneyAmountInput">Сума ($)</label>
          <input id="moneyAmountInput" type="number" min="1" />
        </div>
        <div id="moneyNoteWrap" style="margin-bottom:10px;">
          <label id="moneyNoteLabel" class="field-label" for="moneyNoteInput">Причина</label>
          <input id="moneyNoteInput" type="text" />
        </div>
        <div id="moneyErr" class="err-msg"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:14px;">
          <button id="moneyFormBack" type="button" class="btn">Назад</button>
          <button id="moneyFormSubmit" type="button" class="btn primary">Виконати</button>
        </div>
      </div>
    </div>
  </div>

  <div id="notifsModal" class="modal-bg">
    <div class="modal" style="max-width:540px;">
      <h2 style="font-size:18px;">Запити на водійські права</h2>
      <div id="notifsList" style="margin-top:10px;"></div>
      <button id="closeNotifsBtn" type="button" class="btn" style="width:100%; margin-top:14px;">Закрити</button>
    </div>
  </div>

  <div id="photoViewModal" class="modal-bg">
    <div class="modal" style="max-width:560px;">
      <h2 id="photoViewTitle" style="font-size:18px; margin-bottom:10px;">Паспорт</h2>
      <div style="background:var(--bg); border:1px solid var(--border); border-radius:14px; padding:10px; margin-bottom:14px; text-align:center;">
        <img id="photoViewImg" class="photo-preview-img" style="border-radius:18px;" alt="Паспорт" />
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <button id="photoViewClose" type="button" class="btn">Закрити</button>
        <button id="photoViewDownload" type="button" class="btn primary">Завантажити паспорт</button>
      </div>
    </div>
  </div>

  <div id="toast" class="toast"></div>

  <script>
    (function () {
      let citizens = [];
      let notifs = [];
      let selected = new Set();
      let isDragging = false;
      let dragMoved = false;
      let activeIds = [];
      let activeBlocked = false;
      let activeCitizen = null;
      let showPasswords = false;
      let moneyMode = "salary";
      let toastTimer = null;

      function el(id) { return document.getElementById(id); }

      function showToast(msg) {
        const t = el("toast");
        t.textContent = msg;
        t.classList.add("show");
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2800);
      }

      function anyModalOpen() {
        return el("actionModal").classList.contains("show") || el("notifsModal").classList.contains("show") || el("photoViewModal").classList.contains("show");
      }

      const ADMIN_VEHICLES = [
        { id:"bicycle", label:"Велосипед", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="28" cy="48" r="16" stroke="#1DE9B6" stroke-width="4"/><circle cx="92" cy="48" r="16" stroke="#1DE9B6" stroke-width="4"/><path d="M28 48L48 22H74L92 48M48 22L60 48H28M60 48L79 26M68 20H82M42 18H54" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
        { id:"scooter", label:"Самокат", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="28" cy="52" r="11" stroke="#1DE9B6" stroke-width="4"/><circle cx="92" cy="52" r="11" stroke="#1DE9B6" stroke-width="4"/><path d="M39 52H79L85 18H72M85 18L92 52" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
        { id:"motorcycle", label:"Мотоцикл", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><circle cx="27" cy="48" r="15" stroke="#1DE9B6" stroke-width="4"/><circle cx="93" cy="48" r="15" stroke="#1DE9B6" stroke-width="4"/><path d="M27 48L44 30H64L78 22L93 48M44 30L56 44H74L84 32" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round"/></svg>' },
        { id:"car", label:"Машина", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><path d="M16 44L24 28C26 24 30 21 35 21H78C83 21 88 24 91 29L102 44V52H16V44Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5"/><circle cx="34" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/><circle cx="88" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/></svg>' },
        { id:"minibus", label:"Мікроавтобус", svg:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none"><path d="M14 20C14 17 17 14 20 14H86C91 14 95 17 98 22L108 38V52H14V20Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5"/><circle cx="33" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/><circle cx="88" cy="52" r="11" fill="#0d111a" stroke="#1DE9B6" stroke-width="4"/></svg>' }
      ];
      function adminVUrl(id) {
        const v = ADMIN_VEHICLES.find(function (x) { return x.id === id; }) || ADMIN_VEHICLES[0];
        return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(v.svg);
      }
      function adminGetLicenses(obj) {
        if (!obj) return [];
        const raw = Array.isArray(obj.driverLicenses) ? obj.driverLicenses : (obj.driverLicense ? [obj.driverLicense] : []);
        const seen = new Set();
        const out = [];
        for (let i = 0; i < raw.length; i++) {
          const item = raw[i];
          if (!item || !item.vehicleType || seen.has(item.vehicleType)) continue;
          seen.add(item.vehicleType);
          out.push(item);
          if (out.length >= 3) break;
        }
        return out;
      }
      function adminCalcAge(p) {
        const now = new Date();
        if (p.birthMode === "age") return Number(p.baseAge || 0) + Math.max(0, now.getFullYear() - Number(p.createdYear || now.getFullYear()));
        const parts = String(p.birthDate || "").split("-").map(Number);
        if (!parts[0]) return 0;
        let a = now.getFullYear() - parts[0];
        if ((now.getMonth() + 1) < (parts[1] || 1) || ((now.getMonth() + 1) === (parts[1] || 1) && now.getDate() < (parts[2] || 1))) a--;
        return Math.max(0, a);
      }
      function adminFmtBirth(p) {
        if (p.birthMode === "age") return "Записано у " + (p.createdYear || new Date().getFullYear()) + " р.";
        const parts = String(p.birthDate || "").split("-");
        return parts.length === 3 ? parts[2] + "." + parts[1] + "." + parts[0] : (parts.length === 2 ? parts[1] + "." + parts[0] : (p.birthDate || "—"));
      }
      function adminRoundRect(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
      }
      function adminLoadImg(src) {
        return new Promise(function (res) {
          if (!src) return res(null);
          const i = new Image();
          i.onload = function () { res(i); };
          i.onerror = function () { res(null); };
          i.src = src;
        });
      }
      function adminDrawCover(ctx, img, x, y, w, h) {
        const ir = img.width / img.height;
        const br = w / h;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (ir > br) { sw = img.height * br; sx = (img.width - sw) / 2; }
        else { sh = img.width / br; sy = (img.height - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      }
      async function renderAdminPassportCard(citizen) {
        if (!citizen || !citizen.passport) return "";
        const p = citizen.passport;
        const approvedLic = adminGetLicenses(citizen).filter(function (x) { return x.status === "approved"; }).slice(0, 3);
        const hasDL = approvedLic.length > 0;
        const compact = approvedLic.length >= 2;
        const rowH = compact ? 128 : 190;
        const blocked = !!citizen.isBlocked;
        const W = 920;
        const H = hasDL ? (compact ? (758 + 48 + approvedLic.length * rowH + 34) : 1020) : 920;
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const ctx = c.getContext("2d");
        const border = blocked ? "#ef4444" : (citizen.photoWarningAll ? "#f97316" : "#1de9b6");

        adminRoundRect(ctx, 0, 0, W, H, 42); ctx.fillStyle = "#0f1420"; ctx.fill();
        adminRoundRect(ctx, 4, 4, W - 8, H - 8, 40); ctx.strokeStyle = border; ctx.lineWidth = 7; ctx.stroke();
        ctx.fillStyle = border; ctx.font = "700 32px monospace";
        ctx.fillText(hasDL ? "DIGITAL PASSPORT / DRIVER LICENSE" : "DIGITAL PASSPORT", 54, 96);

        ctx.setLineDash([12, 10]); ctx.strokeStyle = "rgba(29,233,182,.35)"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(54, 136); ctx.lineTo(W - 54, 136); ctx.stroke(); ctx.setLineDash([]);

        ctx.save(); adminRoundRect(ctx, 58, 186, 310, 408, 26); ctx.fillStyle = "#182032"; ctx.fill(); ctx.clip();
        const img = await adminLoadImg(p.photoDataUrl);
        if (img) adminDrawCover(ctx, img, 58, 186, 310, 408);
        ctx.restore();

        const tx = 418;
        ctx.fillStyle = "#8b97ad"; ctx.font = "600 22px monospace"; ctx.fillText("ІМ" + String.fromCharCode(39) + "Я ГРОМАДЯНИНА", tx, 236);
        ctx.fillStyle = "#f8fafc"; ctx.font = "700 42px system-ui, sans-serif";
        ctx.fillText(((p.firstName || "") + " " + (p.lastName || "")).trim(), tx, 290);
        ctx.fillStyle = "#8b97ad"; ctx.font = "600 22px monospace"; ctx.fillText("ПОВНИЙ ВІК", tx, 376);
        const age = adminCalcAge(p);
        ctx.fillStyle = "#fff"; ctx.font = "800 72px system-ui, sans-serif"; ctx.fillText(String(age), tx, 446);
        const aw = ctx.measureText(String(age)).width;
        ctx.fillStyle = border; ctx.font = "700 32px system-ui, sans-serif"; ctx.fillText("років", tx + aw + 14, 440);

        ctx.save();
        if (blocked) ctx.filter = "blur(12px)";
        ctx.fillStyle = "#8b97ad"; ctx.font = "600 20px monospace"; ctx.fillText("ДАТА НАРОДЖЕННЯ", tx, 514);
        ctx.fillStyle = "#e2e8f0"; ctx.font = "700 32px monospace"; ctx.fillText(adminFmtBirth(p), tx, 558);

        const bottomY = hasDL ? 696 : H - 96;
        ctx.textAlign = "right";
        ctx.fillStyle = "#8b97ad"; ctx.font = "600 20px monospace"; ctx.fillText("ID", W - 58, bottomY - 20);
        ctx.fillStyle = "#fff"; ctx.font = "800 58px monospace"; ctx.fillText(String(p.id), W - 58, bottomY + 32);
        ctx.textAlign = "left";
        ctx.restore();

        if (hasDL) {
          const sy = 758;
          ctx.setLineDash([12, 10]); ctx.strokeStyle = "rgba(29,233,182,.5)"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(54, sy); ctx.lineTo(W - 54, sy); ctx.stroke(); ctx.setLineDash([]);
          ctx.save();
          if (blocked) ctx.filter = "blur(12px)";
          if (compact) {
            ctx.fillStyle = border; ctx.font = "700 21px monospace";
            ctx.fillText("ВОДІЙСЬКІ ПРАВА (" + approvedLic.length + "/3)", 58, sy + 32);
            for (let i = 0; i < approvedLic.length; i++) {
              const dl = approvedLic[i];
              const ry = sy + 48 + i * rowH;
              adminRoundRect(ctx, 58, ry, W - 116, 112, 20); ctx.fillStyle = "#141c2b"; ctx.fill();
              ctx.strokeStyle = "rgba(29,233,182,.35)"; ctx.lineWidth = 2; ctx.stroke();
              adminRoundRect(ctx, 74, ry + 14, 132, 84, 14); ctx.fillStyle = "#0d131d"; ctx.fill();
              const vImg = await adminLoadImg(adminVUrl(dl.vehicleType));
              if (vImg) ctx.drawImage(vImg, 84, ry + 22, 112, 68);
              ctx.fillStyle = "#fff"; ctx.font = "800 32px system-ui, sans-serif";
              ctx.fillText(dl.vehicleLabel || "", 230, ry + 52);
              ctx.fillStyle = "#94a3b8"; ctx.font = "600 21px system-ui, sans-serif";
              ctx.fillText(dl.holderName || "", 230, ry + 86);
              ctx.textAlign = "right";
              ctx.fillStyle = "#8b97ad"; ctx.font = "600 16px monospace"; ctx.fillText("ID ПРАВ", W - 82, ry + 42);
              ctx.fillStyle = border; ctx.font = "800 36px monospace"; ctx.fillText(dl.licenseId || "", W - 82, ry + 82);
              ctx.textAlign = "left";
            }
          } else {
            const dl = approvedLic[0];
            adminRoundRect(ctx, 58, sy + 38, 190, 148, 22); ctx.fillStyle = "#141c2b"; ctx.fill();
            ctx.strokeStyle = "rgba(29,233,182,.45)"; ctx.lineWidth = 2.5; ctx.stroke();
            const vImg = await adminLoadImg(adminVUrl(dl.vehicleType));
            if (vImg) ctx.drawImage(vImg, 76, sy + 64, 154, 96);
            ctx.fillStyle = border; ctx.font = "700 22px monospace"; ctx.fillText("ВОДІЙСЬКІ ПРАВА", 282, sy + 66);
            ctx.fillStyle = "#fff"; ctx.font = "800 38px system-ui, sans-serif"; ctx.fillText(dl.vehicleLabel || "", 282, sy + 116);
            ctx.fillStyle = "#94a3b8"; ctx.font = "600 22px system-ui, sans-serif"; ctx.fillText(dl.holderName || "", 282, sy + 160);
            ctx.textAlign = "right";
            ctx.fillStyle = "#8b97ad"; ctx.font = "600 18px monospace"; ctx.fillText("ID ПРАВ", W - 58, sy + 94);
            ctx.fillStyle = border; ctx.font = "800 44px monospace"; ctx.fillText(dl.licenseId || "", W - 58, sy + 146);
            ctx.textAlign = "left";
          }
          ctx.restore();
        }

        if (blocked) {
          const cx = W / 2, cy = H * 0.68;
          ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 18; ctx.beginPath(); ctx.arc(cx, cy - 34, 42, Math.PI, 0, false); ctx.stroke();
          adminRoundRect(ctx, cx - 64, cy - 28, 128, 102, 22); ctx.fillStyle = "#dc2626"; ctx.fill();
          ctx.fillStyle = "#0f1420"; ctx.beginPath(); ctx.arc(cx, cy + 14, 14, 0, Math.PI * 2); ctx.fill();
          ctx.textAlign = "center"; ctx.fillStyle = "#fca5a5"; ctx.font = "800 32px monospace"; ctx.fillText("ЗАБЛОКОВАНО", cx, cy + 124); ctx.textAlign = "left";
        }
        return c.toDataURL("image/png");
      }

      async function openPhotoView(citizen) {
        if (!citizen || !citizen.passport) return;
        const p = citizen.passport;
        el("photoViewTitle").textContent = (((p.firstName || "") + " " + (p.lastName || "")).trim() || ("ID " + p.id)) + " · ID " + p.id;
        el("photoViewImg").src = "";
        el("photoViewModal").classList.add("show");
        const cardUrl = await renderAdminPassportCard(citizen);
        el("photoViewImg").src = cardUrl || p.photoDataUrl || "";
        el("photoViewDownload").onclick = function () {
          const src = cardUrl || p.photoDataUrl || "";
          if (!src) { showToast("Паспорт відсутній"); return; }
          const a = document.createElement("a");
          a.href = src;
          a.download = "passport_" + p.id + ".png";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        };
      }

      async function fetchAll(forceRender) {
        try {
          const [cr, nr] = await Promise.all([
            fetch("/api/admin/citizens", { cache: "no-store" }),
            fetch("/api/admin/notifications", { cache: "no-store" })
          ]);
          if (!cr.ok || !nr.ok) return;
          const cd = await cr.json();
          const nd = await nr.json();
          citizens = cd.citizens || [];
          notifs = (nd.notifications || []).filter(function (n) { return n.status === "pending"; });
          el("notifCount").textContent = String(notifs.length);

          // Прибрати з виділених видалені ID
          const alive = new Set(citizens.map(function (c) { return c.passport.id; }));
          selected.forEach(function (id) { if (!alive.has(id)) selected.delete(id); });

          if (forceRender || (!isDragging && !anyModalOpen())) {
            renderGrid();
          }
        } catch (err) {
          // тихо ігноруємо тимчасовий збій мережі
        }
      }

      function updateSelUI() {
        const n = selected.size;
        el("selCount").textContent = n ? "Обрано: " + n : "";
        el("batchMoneyBtn").classList.toggle("hidden", n === 0);
        el("selectAllBtn").textContent = (citizens.length > 0 && n === citizens.length) ? "Зняти виділення" : "Виділити все";
      }

      function renderGrid() {
        const g = el("cardsGrid");
        g.innerHTML = "";
        if (!citizens.length) {
          const empty = document.createElement("div");
          empty.className = "card";
          empty.style.gridColumn = "1 / -1";
          empty.style.textAlign = "center";
          empty.style.padding = "36px";
          empty.style.color = "#8fa0b8";
          empty.textContent = "Паспортів ще немає.";
          g.appendChild(empty);
          updateSelUI();
          return;
        }
        citizens.forEach(function (c) {
          const p = c.passport;
          const card = document.createElement("div");
          card.className = "card" + (selected.has(p.id) ? " selected" : "") + (c.isBlocked ? " blocked" : "");

          card.addEventListener("mousedown", function () {
            isDragging = true;
            dragMoved = false;
          });
          card.addEventListener("mouseenter", function () {
            if (isDragging) {
              dragMoved = true;
              selected.add(p.id);
              card.classList.add("selected");
              updateSelUI();
            }
          });
          card.addEventListener("click", function () {
            if (dragMoved) { dragMoved = false; return; }
            if (selected.size > 0) {
              if (selected.has(p.id)) selected.delete(p.id);
              else selected.add(p.id);
              renderGrid();
              updateSelUI();
            } else {
              openMenu([p.id], (p.firstName || "") + " " + (p.lastName || "") + " (ID " + p.id + ")", !!c.isBlocked, false, c);
            }
          });

          const head = document.createElement("div");
          head.className = "card-head";

          const img = document.createElement("img");
          img.className = "thumb";
          img.src = p.photoDataUrl || "";
          img.alt = "фото";

          const info = document.createElement("div");
          info.style.flex = "1";
          info.style.minWidth = "0";

          const nameDiv = document.createElement("div");
          nameDiv.style.fontWeight = "700";
          nameDiv.textContent = ((p.firstName || "") + " " + (p.lastName || "")).trim();

          const metaDiv = document.createElement("div");
          metaDiv.className = "meta";
          const balSpan = document.createElement("span");
          balSpan.className = "bal";
          balSpan.textContent = "$ " + c.balance;
          metaDiv.appendChild(balSpan);
          if (c.isBlocked) {
            const bTxt = document.createTextNode(" · ЗАБЛОКОВАНО");
            metaDiv.appendChild(bTxt);
          }

          const extraDiv = document.createElement("div");
          extraDiv.className = "meta";
          const parts = [];
          const lics = adminGetLicenses(c);
          const appLics = lics.filter(function (x) { return x && x.status === "approved"; });
          const pendLics = lics.filter(function (x) { return x && x.status === "pending"; });
          if (appLics.length) parts.push(appLics.map(function (x) { return x.vehicleLabel; }).join(", "));
          if (pendLics.length) parts.push("Запит прав: " + pendLics.length);
          const finesCnt = (c.pendingFines || []).filter(function (f) { return !f.paid; }).length;
          if (finesCnt > 0) parts.push("Штрафів: " + finesCnt);
          if (c.photoWarningAll) parts.push("Зміна фото");
          extraDiv.textContent = parts.join(" · ");

          info.appendChild(nameDiv);
          info.appendChild(metaDiv);
          info.appendChild(extraDiv);
          if (showPasswords) {
            const pwDiv = document.createElement("div");
            pwDiv.className = "pw-line";
            pwDiv.textContent = "Пароль: " + (p.password || "—");
            info.appendChild(pwDiv);
          }

          const idDiv = document.createElement("div");
          idDiv.className = "id-num";
          idDiv.textContent = String(p.id);

          head.appendChild(img);
          head.appendChild(info);
          head.appendChild(idDiv);
          card.appendChild(head);
          g.appendChild(card);
        });
        updateSelUI();
      }

      window.addEventListener("mouseup", function () { isDragging = false; });

      function showModalSection(section) {
        el("modalMainMenu").classList.toggle("hidden", section !== "main");
        el("modalMoneyMenu").classList.toggle("hidden", section !== "moneyMenu");
        el("modalMoneyForm").classList.toggle("hidden", section !== "moneyForm");
      }

      function openMenu(ids, label, isBlocked, openMoneyDirectly, citizenObj) {
        activeIds = ids.slice();
        activeBlocked = !!isBlocked;
        activeCitizen = citizenObj || (activeIds.length === 1 ? (citizens.find(function (c) { return c.passport.id === activeIds[0]; }) || null) : null);
        el("modalTitle").textContent = label;
        const subText = "Обрано записів: " + activeIds.length;
        el("modalSub").textContent = (showPasswords && activeCitizen) ? (subText + " · Пароль: " + (activeCitizen.passport.password || "—")) : subText;
        const bb = el("actBlock");
        bb.textContent = activeBlocked ? "Розблокувати" : "Заблокувати";
        bb.className = activeBlocked ? "btn green" : "btn red";
        bb.classList.toggle("hidden", activeIds.length !== 1);
        el("actViewPhoto").classList.toggle("hidden", activeIds.length !== 1 || !activeCitizen);
        showModalSection(openMoneyDirectly ? "moneyMenu" : "main");
        el("actionModal").classList.add("show");
      }

      function openMoneyForm(mode) {
        moneyMode = mode;
        el("moneyAmountInput").value = "";
        el("moneyNoteInput").value = "";
        el("moneyErr").textContent = "";
        if (mode === "salary") {
          el("moneyFormTitle").textContent = "Зарплата (+ $)";
          el("moneyNoteWrap").classList.add("hidden");
        } else if (mode === "fine") {
          el("moneyFormTitle").textContent = "Штраф (- $)";
          el("moneyNoteLabel").textContent = "Причина";
          el("moneyNoteWrap").classList.remove("hidden");
        } else {
          el("moneyFormTitle").textContent = "Бонус / Нарахування (+ $)";
          el("moneyNoteLabel").textContent = "Призначення";
          el("moneyNoteWrap").classList.remove("hidden");
        }
        showModalSection("moneyForm");
        el("moneyAmountInput").focus();
      }

      async function sendAction(ep, body, toastText) {
        try {
          const res = await fetch(ep, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
          if (!res.ok) {
            showToast("Помилка запиту до сервера");
            return;
          }
          el("actionModal").classList.remove("show");
          if (toastText) showToast(toastText);
          await fetchAll(true);
          if (el("searchBox").classList.contains("collapsed") && el("searchId").value) {
            runSearch();
          }
        } catch (err) {
          showToast("Немає зв'язку з сервером");
        }
      }

      el("actClose").addEventListener("click", function () { el("actionModal").classList.remove("show"); });
      el("actViewPhoto").addEventListener("click", function () {
        const target = activeCitizen;
        el("actionModal").classList.remove("show");
        if (target) openPhotoView(target);
      });
      el("photoViewClose").addEventListener("click", function () { el("photoViewModal").classList.remove("show"); });
      el("photoViewModal").addEventListener("click", function (e) {
        if (e.target === el("photoViewModal")) el("photoViewModal").classList.remove("show");
      });
      el("showPassToggle").addEventListener("change", function () {
        showPasswords = !!el("showPassToggle").checked;
        renderGrid();
        if (el("searchBox").classList.contains("collapsed") && el("searchId").value) {
          runSearch();
        }
      });
      el("actOpenMoney").addEventListener("click", function () { showModalSection("moneyMenu"); });
      el("moneyBackToMain").addEventListener("click", function () { showModalSection("main"); });
      el("moneyFormBack").addEventListener("click", function () { showModalSection("moneyMenu"); });

      el("moneyChoiceSalary").addEventListener("click", function () { openMoneyForm("salary"); });
      el("moneyChoiceFine").addEventListener("click", function () { openMoneyForm("fine"); });
      el("moneyChoiceBonus").addEventListener("click", function () { openMoneyForm("bonus"); });

      el("moneyFormSubmit").addEventListener("click", function () {
        const amt = Number(el("moneyAmountInput").value);
        const note = el("moneyNoteInput").value.trim();
        if (!amt || amt <= 0) {
          el("moneyErr").textContent = "Введіть суму більше 0.";
          return;
        }
        if (moneyMode === "salary") {
          selected.clear();
          sendAction("/api/admin/salary", { ids: activeIds, amount: amt, label: "Зарплата" }, "Зарплата +" + amt + " $");
        } else if (moneyMode === "bonus") {
          selected.clear();
          sendAction("/api/admin/salary", { ids: activeIds, amount: amt, label: note || "Бонус" }, "Нараховано +" + amt + " $");
        } else {
          selected.clear();
          sendAction("/api/admin/fine", { ids: activeIds, amount: amt, reason: note || "Штраф" }, "Виставлено штраф " + amt + " $");
        }
      });

      el("actBlock").addEventListener("click", function () {
        sendAction("/api/admin/block", { id: activeIds[0], blocked: !activeBlocked }, activeBlocked ? "Розблоковано" : "Заблоковано");
      });
      el("actWarn").addEventListener("click", function () {
        sendAction("/api/admin/photo_warning", { ids: activeIds }, "Надіслано попередження про зміну фото");
      });
      el("actDelete").addEventListener("click", function () {
        selected.clear();
        sendAction("/api/admin/delete", { ids: activeIds }, "Паспорт видалено");
      });

      async function renderNotifsModal() {
        await fetchAll(false);
        const list = el("notifsList");
        list.innerHTML = "";
        if (!notifs.length) {
          const empty = document.createElement("div");
          empty.className = "meta";
          empty.textContent = "Нових запитів немає.";
          list.appendChild(empty);
          return;
        }
        for (let i = 0; i < notifs.length; i++) {
          const n = notifs[i];
          const rec = citizens.find(function (c) { return c.passport.id === n.citizenId; });
          const box = document.createElement("div");
          box.className = "notif-card";

          if (rec) {
            const pImg = document.createElement("img");
            pImg.style.width = "100%";
            pImg.style.borderRadius = "14px";
            pImg.style.display = "block";
            pImg.style.marginBottom = "10px";
            pImg.style.cursor = "zoom-in";
            pImg.alt = "Паспорт ID " + rec.passport.id;
            pImg.addEventListener("click", function () {
              openPhotoView(rec);
            });
            box.appendChild(pImg);
            renderAdminPassportCard(rec).then(function (u) {
              if (u) pImg.src = u;
            });
          }

          const title = document.createElement("div");
          title.style.fontWeight = "700";
          const ownerText = rec ? ((rec.passport.firstName || "") + " " + (rec.passport.lastName || "")).trim() : ("ID " + n.citizenId);
          const ageText = rec ? (" · " + adminCalcAge(rec.passport) + " р.") : "";
          title.textContent = ownerText + ageText + " · " + n.vehicleLabel;

          const sub = document.createElement("div");
          sub.className = "meta";
          sub.textContent = "Ім" + String.fromCharCode(39) + "я в правах: " + (n.holderName || ownerText);

          const row = document.createElement("div");
          row.style.display = "grid";
          row.style.gridTemplateColumns = "1fr 1fr";
          row.style.gap = "8px";
          row.style.marginTop = "10px";

          const ok = document.createElement("button");
          ok.type = "button";
          ok.className = "btn green";
          ok.textContent = "✓ Дозволити";
          ok.addEventListener("click", async function () {
            await fetch("/api/admin/license_resolve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ notifId: n.notifId, approve: true })
            });
            showToast("Водійські права підтверджено");
            await renderNotifsModal();
            await fetchAll(true);
          });

          const no = document.createElement("button");
          no.type = "button";
          no.className = "btn red";
          no.textContent = "✕ Відхилити";
          no.addEventListener("click", async function () {
            await fetch("/api/admin/license_resolve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ notifId: n.notifId, approve: false })
            });
            showToast("Заявку відхилено (блок 10 хв)");
            await renderNotifsModal();
            await fetchAll(true);
          });

          row.appendChild(ok);
          row.appendChild(no);
          box.appendChild(title);
          box.appendChild(sub);
          box.appendChild(row);
          list.appendChild(box);
        }
      }

      el("notifsBtn").addEventListener("click", async function () {
        await renderNotifsModal();
        el("notifsModal").classList.add("show");
      });
      el("closeNotifsBtn").addEventListener("click", function () {
        el("notifsModal").classList.remove("show");
      });

      el("selectAllBtn").addEventListener("click", function () {
        if (citizens.length > 0 && selected.size === citizens.length) selected.clear();
        else citizens.forEach(function (c) { selected.add(c.passport.id); });
        renderGrid();
      });

      el("batchMoneyBtn").addEventListener("click", function () {
        openMenu(Array.from(selected), "Операція з $", false, true);
      });

      el("tabCheck").addEventListener("click", function () {
        el("tabCheck").classList.add("active");
        el("tabBrowse").classList.remove("active");
        el("checkView").classList.remove("hidden");
        el("browseView").classList.add("hidden");
      });

      el("tabBrowse").addEventListener("click", function () {
        el("tabBrowse").classList.add("active");
        el("tabCheck").classList.remove("active");
        el("browseView").classList.remove("hidden");
        el("checkView").classList.add("hidden");
        fetchAll(true);
      });

      el("resetSearchBtn").addEventListener("click", function () {
        el("searchBox").classList.remove("collapsed");
        el("resetSearchBtn").classList.add("hidden");
        el("searchId").value = "";
        el("checkResult").innerHTML = "";
      });

      async function runSearch() {
        const id = Number(el("searchId").value);
        el("searchBox").classList.add("collapsed");
        el("resetSearchBtn").classList.remove("hidden");
        const out = el("checkResult");
        out.innerHTML = "";

        try {
          const res = await fetch("/api/admin/citizens/" + id, { cache: "no-store" });
          if (!res.ok) {
            const empty = document.createElement("div");
            empty.className = "card";
            empty.style.textAlign = "center";
            empty.style.padding = "40px";
            empty.textContent = "Такого паспорта не існує";
            out.appendChild(empty);
            return;
          }
          const c = await res.json();
          const p = c.passport;

          const card = document.createElement("div");
          card.className = "card" + (c.isBlocked ? " blocked" : "");
          card.style.padding = "24px";
          card.style.display = "flex";
          card.style.gap = "20px";
          card.style.alignItems = "flex-start";
          card.style.flexWrap = "wrap";

          const img = document.createElement("img");
          img.src = p.photoDataUrl || "";
          img.style.width = "160px";
          img.style.height = "210px";
          img.style.borderRadius = "14px";
          img.style.objectFit = "cover";
          img.style.cursor = "pointer";
          img.addEventListener("click", function () {
            openMenu([p.id], ((p.firstName || "") + " " + (p.lastName || "")).trim() + " (ID " + p.id + ")", !!c.isBlocked, false, c);
          });

          const right = document.createElement("div");
          right.style.flex = "1";
          right.style.minWidth = "220px";

          const title = document.createElement("div");
          title.style.fontSize = "24px";
          title.style.fontWeight = "800";
          title.textContent = ((p.firstName || "") + " " + (p.lastName || "")).trim();

          const meta = document.createElement("div");
          meta.className = "meta";
          meta.style.marginTop = "8px";
          meta.style.fontSize = "15px";
          meta.textContent = "ID: " + p.id + " · $ " + c.balance + (c.isBlocked ? " · ЗАБЛОКОВАНО" : "");

          const btns = document.createElement("div");
          btns.style.display = "flex";
          btns.style.flexWrap = "wrap";
          btns.style.gap = "8px";
          btns.style.marginTop = "18px";

          const dollarBtn = document.createElement("button");
          dollarBtn.type = "button";
          dollarBtn.className = "btn dollar";
          dollarBtn.textContent = "$";
          dollarBtn.addEventListener("click", function () {
            openMenu([p.id], ((p.firstName || "") + " " + (p.lastName || "")).trim(), !!c.isBlocked, true);
          });

          const blockBtn = document.createElement("button");
          blockBtn.type = "button";
          blockBtn.className = c.isBlocked ? "btn green" : "btn red";
          blockBtn.textContent = c.isBlocked ? "Розблокувати" : "Заблокувати";
          blockBtn.addEventListener("click", function () {
            sendAction("/api/admin/block", { id: p.id, blocked: !c.isBlocked }, c.isBlocked ? "Розблоковано" : "Заблоковано");
          });

          const viewBtn = document.createElement("button");
          viewBtn.type = "button";
          viewBtn.className = "btn";
          viewBtn.textContent = "Паспорт";
          viewBtn.addEventListener("click", function () {
            openPhotoView(c);
          });

          const menuBtn = document.createElement("button");
          menuBtn.type = "button";
          menuBtn.className = "btn";
          menuBtn.textContent = "Дії";
          menuBtn.addEventListener("click", function () {
            openMenu([p.id], ((p.firstName || "") + " " + (p.lastName || "")).trim() + " (ID " + p.id + ")", !!c.isBlocked, false, c);
          });

          btns.appendChild(dollarBtn);
          btns.appendChild(blockBtn);
          btns.appendChild(viewBtn);
          btns.appendChild(menuBtn);

          right.appendChild(title);
          right.appendChild(meta);
          if (showPasswords) {
            const pwLine = document.createElement("div");
            pwLine.className = "pw-line";
            pwLine.textContent = "Пароль: " + (p.password || "—");
            right.appendChild(pwLine);
          }
          right.appendChild(btns);
          card.appendChild(img);
          card.appendChild(right);
          out.appendChild(card);
        } catch (err) {
          showToast("Помилка пошуку");
        }
      }

      el("searchBtn").addEventListener("click", runSearch);
      el("searchId").addEventListener("keydown", function (e) { if (e.key === "Enter") runSearch(); });

      // Заборона виділення та копіювання тексту
      document.addEventListener("copy", function (e) { e.preventDefault(); });
      document.addEventListener("cut", function (e) { e.preventDefault(); });
      document.addEventListener("dragstart", function (e) { e.preventDefault(); });
      document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      document.addEventListener("selectstart", function (e) {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
        e.preventDefault();
      });
      document.addEventListener("keydown", function (e) {
        if ((e.ctrlKey || e.metaKey) && ["c", "x", "a"].includes(e.key.toLowerCase())) {
          if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
            if (e.key.toLowerCase() !== "a") e.preventDefault();
            return;
          }
          e.preventDefault();
        }
      });

      fetchAll(true);
      setInterval(function () { fetchAll(false); }, 3500);
    })();
  </script>
</body>
</html>
"""


class PassportHandler(BaseHTTPRequestHandler):
    # Повністю вимикаємо спам GET/POST логів у терміналі
    def log_message(self, fmt, *args):
        return

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, code, payload):
        try:
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self._cors()
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _send_html(self, html, code=200):
        try:
            raw = html.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self._cors()
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def _read_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_OPTIONS(self):
        try:
            self.send_response(204)
            self._cors()
            self.end_headers()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def do_GET(self):
        try:
            path = urlparse(self.path).path
            if path in ("/", "/admin"):
                self._send_html(ADMIN_HTML)
                return
            if path == "/api/admin/citizens":
                with LOCK:
                    recs = [r for r in list_all_records() if not r.get("pendingDelete")]
                    out = []
                    for r in recs:
                        clean_r = sanitize_public_record(r)
                        clean_r["balance"] = calc_balance(r)
                        sync_license_fields(clean_r)
                        out.append(clean_r)
                self._send_json(200, {"citizens": out})
                return
            if path == "/api/admin/notifications":
                with LOCK:
                    self._send_json(200, {"notifications": read_json(NOTIFS_FILE, [])})
                return
            if path.startswith("/api/admin/citizens/"):
                uid_s = path.split("/")[-1]
                if not uid_s.isdigit():
                    self._send_json(400, {"error": "invalid"})
                    return
                with LOCK:
                    rec = read_json(user_file(int(uid_s)), None)
                    if not rec or rec.get("pendingDelete"):
                        self._send_json(404, {"error": "not found"})
                        return
                    clean_rec = sanitize_public_record(rec)
                    clean_rec["balance"] = calc_balance(rec)
                    sync_license_fields(clean_rec)
                self._send_json(200, clean_rec)
                return
            self._send_json(404, {"error": "not found"})
        except Exception as exc:
            log_error(f"GET {self.path}: {exc}")
            self._send_json(500, {"error": "server error"})

    def do_POST(self):
        try:
            path = urlparse(self.path).path
            body = self._read_body()
            with LOCK:
                if path == "/api/check_password":
                    pw = str(body.get("password", "")).strip()
                    taken = False
                    if pw:
                        taken = any(
                            not r.get("pendingDelete") and str(r.get("passport", {}).get("password", "")).strip() == pw
                            for r in list_all_records()
                        )
                    self._send_json(200, {"taken": taken})
                    return

                if path == "/api/check_id":
                    raw_desired = body.get("desiredId")
                    try:
                        desired_id = int(str(raw_desired).strip())
                    except (TypeError, ValueError):
                        self._send_json(400, {"ok": False, "error": "Некоректний ID."})
                        return
                    if desired_id < MIN_ID:
                        self._send_json(400, {"ok": False, "error": f"ID має бути від {MIN_ID}."})
                        return
                    used_ids = {
                        int(r["passport"]["id"])
                        for r in list_all_records()
                        if not r.get("pendingDelete") and r.get("passport", {}).get("id") is not None
                    }
                    available = desired_id not in used_ids
                    nearest = desired_id if available else find_nearest_free_id(desired_id, used_ids, MIN_ID)
                    self._send_json(200, {
                        "ok": True,
                        "available": available,
                        "desiredId": desired_id,
                        "nearestFreeId": nearest,
                    })
                    return

                if path == "/api/device_lookup":
                    dk = str(body.get("deviceKey", "")).strip()
                    if not dk or len(dk) < 8:
                        self._send_json(200, {"found": False})
                        return
                    target = next(
                        (r for r in list_all_records() if not r.get("pendingDelete") and dk in get_device_keys(r)),
                        None,
                    )
                    if not target:
                        self._send_json(200, {"found": False})
                        return
                    clean_target = sanitize_public_record(target)
                    clean_target["balance"] = calc_balance(target)
                    sync_license_fields(clean_target)
                    self._send_json(200, {"found": True, "record": clean_target})
                    return

                if path == "/api/sync":
                    raw_desired = body.get("desiredId")
                    desired_id = None
                    if raw_desired is not None and str(raw_desired).strip() != "":
                        try:
                            d_int = int(raw_desired)
                            if d_int >= MIN_ID:
                                desired_id = d_int
                        except (TypeError, ValueError):
                            desired_id = None
                    secret = str(body.get("clientSecret", "")).strip()
                    dk = str(body.get("deviceKey", "")).strip()
                    is_create = bool(body.get("isCreate", False))
                    passport = body.get("passport") or {}
                    pw = str(passport.get("password", "")).strip()
                    passport["password"] = pw

                    if is_create:
                        reconcile_storage()
                    active_recs = [r for r in list_all_records() if not is_deleted_record(r)]
                    existing_by_secret = next(
                        (r for r in active_recs if secret and r.get("passport", {}).get("clientSecret") == secret),
                        None,
                    )
                    existing_by_pw = next(
                        (r for r in active_recs if pw and str(r.get("passport", {}).get("password", "")).strip() == pw),
                        None,
                    )
                    existing_by_device = next(
                        (r for r in active_recs if dk and len(dk) >= 8 and dk in get_device_keys(r)),
                        None,
                    )

                    rec = None
                    if is_create:
                        if existing_by_secret:
                            rec = existing_by_secret
                            if dk:
                                attach_device_key(rec, dk, exclusive=True, all_recs=active_recs)
                                write_json(user_file(rec["passport"]["id"]), rec)
                        elif existing_by_pw:
                            self._send_json(200, {"status": "password_taken"})
                            return
                        else:
                            used_ids = {
                                int(r["passport"]["id"])
                                for r in active_recs
                                if r.get("passport", {}).get("id") is not None
                            }
                            assigned_id = (
                                find_nearest_free_id(desired_id, used_ids, MIN_ID)
                                if desired_id is not None
                                else find_smallest_free_id(used_ids, MIN_ID)
                            )
                            passport["id"] = assigned_id
                            passport["clientSecret"] = secret
                            tx = make_tx(assigned_id, "initial_bonus", INITIAL_BONUS, "Створення паспорта")
                            append_global_ledger(tx)
                            rec = {
                                "passport": passport, "driverLicense": None, "driverLicenses": [], "licenseCooldown": None,
                                "transactions": [tx], "pendingFines": [], "photoWarningAll": False,
                                "pendingDelete": False, "isBlocked": False, "loginRequests": [],
                                "deviceKeys": [], "lastSeenAt": now_iso(),
                            }
                            if dk:
                                attach_device_key(rec, dk, exclusive=True, all_recs=active_recs)
                            write_json(user_file(assigned_id), rec)
                    else:
                        rec = existing_by_secret or existing_by_pw or existing_by_device
                        if not rec:
                            self._send_json(200, {"status": "delete"})
                            return
                        if dk:
                            attach_device_key(rec, dk, exclusive=False)
                        rec["lastSeenAt"] = now_iso()
                        write_json(user_file(rec["passport"]["id"]), rec)

                    if is_deleted_record(rec):
                        cleanup_citizen_data(rec["passport"]["id"])
                        self._send_json(200, {"status": "delete"})
                        return

                    sync_license_fields(rec)
                    self._send_json(200, {
                        "status": "ok",
                        "assignedId": rec["passport"]["id"],
                        "passport": rec["passport"],
                        "balance": calc_balance(rec),
                        "txIds": [t.get("txId") for t in rec.get("transactions", [])],
                        "pendingFines": [f for f in rec.get("pendingFines", []) if not f.get("paid")],
                        "photoWarningAll": rec.get("photoWarningAll", False),
                        "isBlocked": rec.get("isBlocked", False),
                        "driverLicense": rec.get("driverLicense"),
                        "driverLicenses": rec.get("driverLicenses", []),
                        "licenseCooldown": rec.get("licenseCooldown"),
                        "loginRequests": [],
                    })
                    return

                if path == "/api/login_request":
                    pw = str(body.get("password", "")).strip()
                    dk = str(body.get("deviceKey", "")).strip()
                    active_recs = [r for r in list_all_records() if not r.get("pendingDelete")]
                    target = next((r for r in active_recs if r.get("passport", {}).get("password") == pw), None)
                    if not target:
                        self._send_json(404, {"ok": False, "error": "Паспорта з таким паролем не знайдено."})
                        return
                    if dk:
                        attach_device_key(target, dk, exclusive=True, all_recs=active_recs)
                    target["lastSeenAt"] = now_iso()
                    write_json(user_file(target["passport"]["id"]), target)
                    clean_target = sanitize_public_record(target)
                    clean_target["balance"] = calc_balance(target)
                    sync_license_fields(clean_target)
                    self._send_json(200, {"ok": True, "status": "approved", "record": clean_target})
                    return

                if path == "/api/login_status":
                    uid = int(body.get("citizenId", 0))
                    req_id = body.get("requestId")
                    rec = read_json(user_file(uid), None)
                    if not rec:
                        self._send_json(404, {"status": "rejected"})
                        return
                    req = next((x for x in rec.get("loginRequests", []) if x.get("requestId") == req_id), None)
                    if not req:
                        self._send_json(200, {"status": "pending"})
                        return
                    if req["status"] == "approved":
                        rec["balance"] = calc_balance(rec)
                        sync_license_fields(rec)
                        self._send_json(200, {"status": "approved", "record": rec})
                        return
                    self._send_json(200, {"status": req["status"]})
                    return

                if path == "/api/resolve_login":
                    uid = int(body.get("id", 0))
                    req_id = body.get("requestId")
                    approve = bool(body.get("approve"))
                    rec = read_json(user_file(uid), None)
                    if rec:
                        for x in rec.get("loginRequests", []):
                            if x.get("requestId") == req_id:
                                x["status"] = "approved" if approve else "rejected"
                        write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/license/request":
                    uid = int(body.get("id", 0))
                    rec = read_json(user_file(uid), None)
                    if not rec or rec.get("pendingDelete"):
                        self._send_json(404, {"ok": False, "error": "Паспорт не знайдено."})
                        return
                    cooldown = rec.get("licenseCooldown")
                    if cooldown and cooldown.get("blockedUntil"):
                        try:
                            if datetime.fromisoformat(cooldown["blockedUntil"]) > datetime.now():
                                self._send_json(400, {"ok": False, "error": "Тимчасове обмеження після відхилення заявки."})
                                return
                        except ValueError:
                            pass
                    lics = get_licenses(rec)
                    if any(x.get("status") == "pending" for x in lics):
                        self._send_json(400, {"ok": False, "error": "Попередній запит на водійські права ще очікує відповіді адміністратора."})
                        return
                    vtype = str(body.get("vehicleType", "bicycle")).strip()
                    vlabel = str(body.get("vehicleLabel", "Велосипед")).strip()
                    holder = str(body.get("holderName", "")).strip()
                    if any(x.get("vehicleType") == vtype for x in lics):
                        self._send_json(400, {"ok": False, "error": "Водійські права на цей транспорт вже є або на розгляді."})
                        return
                    if len(lics) >= MAX_DRIVER_LICENSES:
                        self._send_json(400, {"ok": False, "error": f"Можна мати максимум {MAX_DRIVER_LICENSES} водійських прав."})
                        return
                    meta = read_json(META_FILE, {"nextLicenseSeq": 1})
                    lic_id = f"1/{meta['nextLicenseSeq']}"
                    meta["nextLicenseSeq"] += 1
                    write_json(META_FILE, meta)
                    new_lic = {
                        "licenseId": lic_id,
                        "vehicleType": vtype,
                        "vehicleLabel": vlabel,
                        "holderName": holder,
                        "status": "pending",
                        "requestedAt": now_iso(),
                    }
                    lics.append(new_lic)
                    rec["driverLicenses"] = lics
                    sync_license_fields(rec)
                    write_json(user_file(uid), rec)
                    notifs = read_json(NOTIFS_FILE, [])
                    notifs = [
                        n for n in notifs
                        if not (_safe_int(n.get("citizenId")) == uid and n.get("status") == "pending" and str(n.get("vehicleType", "")) == vtype)
                    ]
                    notifs.insert(0, {
                        "notifId": f"dl_{uuid.uuid4().hex[:8]}",
                        "citizenId": uid,
                        "vehicleType": vtype,
                        "vehicleLabel": vlabel,
                        "holderName": holder,
                        "status": "pending",
                        "createdAt": now_iso(),
                    })
                    write_json(NOTIFS_FILE, notifs)
                    self._send_json(200, {"ok": True, "licenseId": lic_id, "driverLicenses": rec["driverLicenses"]})
                    return

                if path == "/api/admin/license_resolve":
                    nid = body.get("notifId")
                    approve = bool(body.get("approve"))
                    notifs = read_json(NOTIFS_FILE, [])
                    target = next((n for n in notifs if n.get("notifId") == nid), None)
                    if target and target.get("status") == "pending":
                        target["status"] = "approved" if approve else "rejected"
                        write_json(NOTIFS_FILE, notifs)
                        rec = read_json(user_file(target["citizenId"]), None)
                        if rec and not rec.get("pendingDelete"):
                            lics = get_licenses(rec)
                            target_vt = str(target.get("vehicleType", "")).strip()
                            match_idx = next(
                                (i for i, x in enumerate(lics) if x.get("status") == "pending" and (not target_vt or str(x.get("vehicleType", "")) == target_vt)),
                                None,
                            )
                            if approve:
                                if match_idx is not None:
                                    lics[match_idx]["status"] = "approved"
                                    lics[match_idx]["approvedAt"] = now_iso()
                                rec["licenseCooldown"] = None
                            else:
                                if match_idx is not None:
                                    lics.pop(match_idx)
                                prev = int((rec.get("licenseCooldown") or {}).get("rejectCount", 0))
                                nxt = prev + 1
                                until = (datetime.now() + timedelta(minutes=10)).isoformat(timespec="seconds")
                                rec["licenseCooldown"] = {"blockedUntil": until, "rejectCount": nxt}
                            rec["driverLicenses"] = lics
                            sync_license_fields(rec)
                            write_json(user_file(target["citizenId"]), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/admin/block":
                    uid = int(body.get("id", 0))
                    rec = read_json(user_file(uid), None)
                    if rec:
                        rec["isBlocked"] = bool(body.get("blocked"))
                        write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/pay_fine":
                    uid = int(body.get("id", 0))
                    fine_id = body.get("fineId")
                    rec = read_json(user_file(uid), None)
                    if not rec:
                        self._send_json(404, {"ok": False})
                        return
                    fine = next((f for f in rec.get("pendingFines", []) if f.get("fineId") == fine_id and not f.get("paid")), None)
                    if not fine:
                        self._send_json(400, {"ok": False, "error": "Штраф вже оплачено."})
                        return
                    bal = calc_balance(rec)
                    if bal < int(fine["amount"]):
                        self._send_json(400, {"ok": False, "error": f"Недостатньо коштів: потрібно {fine['amount']}$, є {bal}$."})
                        return
                    tx = make_tx(uid, "fine_paid", -int(fine["amount"]), f"Оплата штрафу: {fine.get('reason','')}")
                    fine["paid"] = True
                    fine["paidTxId"] = tx["txId"]
                    rec["transactions"].append(tx)
                    append_global_ledger(tx)
                    write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True, "balance": calc_balance(rec)})
                    return

                if path == "/api/clear_photo_warning":
                    uid = int(body.get("id", 0))
                    rec = read_json(user_file(uid), None)
                    if rec:
                        rec["photoWarningAll"] = False
                        new_photo = body.get("photoDataUrl")
                        if isinstance(new_photo, str) and new_photo.startswith("data:image/"):
                            rec.setdefault("passport", {})["photoDataUrl"] = new_photo
                        write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/admin/salary":
                    amt = int(body.get("amount", 0))
                    label = str(body.get("label", "Зарплата"))
                    for uid in body.get("ids", []):
                        rec = read_json(user_file(uid), None)
                        if rec and amt > 0:
                            tx = make_tx(uid, "salary", amt, label)
                            rec.setdefault("transactions", []).append(tx)
                            append_global_ledger(tx)
                            write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/admin/fine":
                    amt = int(body.get("amount", 0))
                    reason = str(body.get("reason", "Штраф"))
                    for uid in body.get("ids", []):
                        rec = read_json(user_file(uid), None)
                        if rec and amt > 0:
                            rec.setdefault("pendingFines", []).append({
                                "fineId": f"fine_{uuid.uuid4().hex[:8]}",
                                "amount": amt,
                                "reason": reason,
                                "createdAt": now_iso(),
                                "paid": False,
                            })
                            write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/admin/photo_warning":
                    for uid in body.get("ids", []):
                        rec = read_json(user_file(uid), None)
                        if rec:
                            rec["photoWarningAll"] = True
                            write_json(user_file(uid), rec)
                    self._send_json(200, {"ok": True})
                    return

                if path == "/api/admin/delete":
                    raw_ids = body.get("ids")
                    del_ids = list(raw_ids) if isinstance(raw_ids, list) else []
                    if body.get("id") is not None:
                        del_ids.append(body.get("id"))
                    for uid in del_ids:
                        cleanup_citizen_data(uid)
                    reconcile_storage()
                    self._send_json(200, {"ok": True})
                    return

            self._send_json(404, {"error": "unknown endpoint"})
        except Exception as exc:
            log_error(f"POST {self.path}: {exc}")
            self._send_json(500, {"error": "server error"})


CITIZEN_POST_PATHS = {
    "/api/check_password",
    "/api/check_id",
    "/api/device_lookup",
    "/api/sync",
    "/api/login_request",
    "/api/login_status",
    "/api/resolve_login",
    "/api/license/request",
    "/api/pay_fine",
    "/api/clear_photo_warning",
}


class CitizenHandler(PassportHandler):
    """Окремий порт :8007 для телефонів і ПК — віддає passport.html з тієї ж папки."""

    def do_GET(self):
        try:
            path = urlparse(self.path).path
            if path == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return
            if path in ("/", "/passport", "/passport.html", "/index.html"):
                self._send_html(get_latest_passport_html(), 200)
                return
            self._send_json(404, {"error": "not found"})
        except Exception as exc:
            log_error(f"CITIZEN GET {self.path}: {exc}")
            self._send_json(500, {"error": "server error"})

    def do_POST(self):
        path = urlparse(self.path).path
        if path not in CITIZEN_POST_PATHS:
            self._send_json(403, {"error": "forbidden"})
            return
        super().do_POST()


class QuietHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True

    def handle_error(self, request, client_address):
        exc = sys.exc_info()[1]
        if isinstance(exc, (BrokenPipeError, ConnectionResetError, ConnectionAbortedError)):
            return
        log_error(f"Помилка з'єднання {client_address[0]}: {exc}")


if __name__ == "__main__":
    citizen_server = None
    admin_server = None
    try:
        ensure_storage()
        reconcile_storage(cleanup_all_tmp=True)
        reconcile_thread = threading.Thread(target=reconcile_loop, daemon=True)
        reconcile_thread.start()
        admin_server = QuietHTTPServer((HOST, PORT), PassportHandler)
        citizen_server = QuietHTTPServer((HOST, CITIZEN_PORT), CitizenHandler)
        citizen_thread = threading.Thread(target=citizen_server.serve_forever, daemon=True)
        citizen_thread.start()
        print(
            f"Адмін: {DISPLAY_IP}:{PORT}  |  Паспорт: {DISPLAY_IP}:{CITIZEN_PORT}  |  Стан: працює",
            flush=True,
        )
        admin_server.serve_forever()
    except KeyboardInterrupt:
        print("\\nСтан: зупинено", flush=True)
    except Exception as exc:
        log_error(f"Критична помилка запуску: {exc}")
        sys.exit(1)
    finally:
        if citizen_server:
            citizen_server.shutdown()
            citizen_server.server_close()
        if admin_server:
            admin_server.server_close()
`;
}

export function generateReadmeTxt(
  serverAddress = '192.168.31.223:8006',
  citizenPort = 8007
): string {
  const cleanAddr = serverAddress.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const host = cleanAddr.includes(':') ? cleanAddr.split(':')[0] : cleanAddr;
  const port = cleanAddr.includes(':') ? cleanAddr.split(':')[1] : '8006';
  return `ІНСТРУКЦІЯ З ЗАПУСКУ
====================

1. Покладіть passport.html та server.py в одну папку.
2. Запустіть сервер Python 3:
   python server.py
3. Адмін-панель у Chrome: http://${host}:${port}
4. Відкрийте паспорт на телефоні або ПК у тій самій Wi-Fi мережі:
   http://${host}:${citizenPort}
   (Сервер напряму віддає файл passport.html з цієї ж папки.)
5. Також можна відкривати файл passport.html напряму на ПК — він звертається до сервера за адресою http://${host}:${port}.
6. Якщо телефон не бачить сторінку, дозвольте порти ${port} та ${citizenPort} у брандмауері Windows.
`;
}
