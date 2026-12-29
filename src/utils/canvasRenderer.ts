import { DriverLicenseData, IssuedDocument, PassportData } from '../types/passport';
import { computeCurrentAge, formatBirthLabel } from './passportMath';
import { getVehicleDataUrl } from './vehicles';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) return lines.slice(0, maxLines);
  return lines;
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y: number,
  x2: number,
  color = 'rgba(29, 233, 182, 0.35)'
) {
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawRedLockOverlay(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // Subtle dark crimson tint over lower area
  ctx.save();
  drawRoundedRect(ctx, 18, H / 2 - 40, W - 36, H / 2 + 22, 26);
  ctx.fillStyle = 'rgba(15, 10, 14, 0.52)';
  ctx.fill();

  const cx = W / 2;
  const cy = H * 0.68;

  // Glow circle behind lock
  const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 150);
  glow.addColorStop(0, 'rgba(239, 68, 68, 0.38)');
  glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 150, 0, Math.PI * 2);
  ctx.fill();

  // Lock shackle
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy - 34, 42, Math.PI, 0, false);
  ctx.stroke();

  // Lock body
  drawRoundedRect(ctx, cx - 64, cy - 28, 128, 102, 22);
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  ctx.strokeStyle = '#FCA5A5';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Keyhole
  ctx.fillStyle = '#0F1420';
  ctx.beginPath();
  ctx.arc(cx, cy + 14, 14, 0, Math.PI * 2);
  ctx.fill();
  drawRoundedRect(ctx, cx - 6, cy + 20, 12, 26, 4);
  ctx.fill();

  // Label
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FCA5A5';
  ctx.font = '800 32px "JetBrains Mono", monospace';
  ctx.fillText('ЗАБЛОКОВАНО', cx, cy + 124);
  ctx.textAlign = 'left';
  ctx.restore();
}

export async function renderPassportCanvasDataUrl(
  passport: PassportData,
  options?: {
    yearOverride?: number;
    photoWarning?: boolean;
    driverLicense?: DriverLicenseData | null;
    driverLicenses?: DriverLicenseData[];
    isBlocked?: boolean;
  }
): Promise<string> {
  const rawLicenses =
    options?.driverLicenses && options.driverLicenses.length > 0
      ? options.driverLicenses
      : options?.driverLicense
      ? [options.driverLicense]
      : [];
  const approvedLicenses = rawLicenses.filter((l) => l && l.status === 'approved').slice(0, 3);
  const hasApprovedLicense = approvedLicenses.length > 0;
  const isBlocked = !!options?.isBlocked;

  // Square dark card matching reference style; expands gracefully for 1..3 driver licenses on same image
  const W = 920;
  const rowH = approvedLicenses.length >= 2 ? 128 : 190;
  const H = hasApprovedLicense ? 772 + approvedLicenses.length * rowH + 46 : 920;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const now = options?.yearOverride
    ? new Date(options.yearOverride, new Date().getMonth(), new Date().getDate())
    : new Date();
  const age = computeCurrentAge(
    passport.birthMode,
    passport.birthDate,
    passport.baseAge,
    passport.createdYear,
    now
  );
  const birthLabel = formatBirthLabel(passport);

  const borderColor = isBlocked
    ? '#EF4444'
    : options?.photoWarning
    ? '#F97316'
    : '#1DE9B6';

  // Outer dark background
  drawRoundedRect(ctx, 0, 0, W, H, 42);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#121726');
  bg.addColorStop(0.5, '#0F1420');
  bg.addColorStop(1, '#0B0F1A');
  ctx.fillStyle = bg;
  ctx.fill();

  // Subtle corner glow inside clip
  ctx.save();
  drawRoundedRect(ctx, 0, 0, W, H, 42);
  ctx.clip();
  const glow = ctx.createRadialGradient(W * 0.2, 0, 20, W * 0.2, 0, 520);
  glow.addColorStop(0, isBlocked ? 'rgba(239, 68, 68, 0.14)' : 'rgba(29, 233, 182, 0.09)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Thick mint-teal rounded outer border (inspired by attached reference)
  drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 40);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Header
  ctx.fillStyle = borderColor;
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(
    hasApprovedLicense ? 'DIGITAL PASSPORT  /  DRIVER LICENSE' : 'DIGITAL PASSPORT',
    54,
    98
  );

  // Dashed divider below header
  drawDashedLine(
    ctx,
    54,
    136,
    W - 54,
    isBlocked ? 'rgba(239,68,68,0.35)' : 'rgba(29, 233, 182, 0.32)'
  );

  // Photo box (left side — NEVER blurred even when blocked!)
  const photoX = 58;
  const photoY = 186;
  const photoW = 310;
  const photoH = 408;

  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 26);
  ctx.fillStyle = '#182032';
  ctx.fill();
  ctx.clip();

  const img = await loadImage(passport.photoDataUrl);
  if (img) {
    drawCoverImage(ctx, img, photoX, photoY, photoW, photoH);
  } else {
    ctx.fillStyle = '#1F293D';
    ctx.fillRect(photoX, photoY, photoW, photoH);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 26px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('НЕМАЄ ФОТО', photoX + photoW / 2, photoY + photoH / 2 + 8);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 26);
  ctx.strokeStyle = isBlocked
    ? 'rgba(239, 68, 68, 0.5)'
    : options?.photoWarning
    ? '#F97316'
    : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = options?.photoWarning ? 4 : 2;
  ctx.stroke();

  // Right side: Name and Age (NEVER blurred even when blocked!)
  const tx = 418;
  const maxTextW = W - tx - 54;

  ctx.fillStyle = '#8B97AD';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText("ІМ'Я ГРОМАДЯНИНА", tx, 238);

  const fullName = `${passport.firstName || ''} ${passport.lastName || ''}`.trim() || '—';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 44px Manrope, system-ui, sans-serif';
  const nameLines = wrapText(ctx, fullName, maxTextW, 2);
  let yCursor = 294;
  for (const line of nameLines) {
    ctx.fillText(line, tx, yCursor);
    yCursor += 54;
  }

  const ageLabelY = Math.max(yCursor + 34, 384);
  ctx.fillStyle = '#8B97AD';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText('ПОВНИЙ ВІК', tx, ageLabelY);

  const ageValY = ageLabelY + 66;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 72px Manrope, system-ui, sans-serif';
  ctx.fillText(String(age), tx, ageValY);
  const aw = ctx.measureText(String(age)).width;
  const mod100 = age % 100;
  const mod10 = age % 10;
  const ageUnit =
    mod100 >= 11 && mod100 <= 14
      ? 'років'
      : mod10 === 1
      ? 'рік'
      : mod10 >= 2 && mod10 <= 4
      ? 'роки'
      : 'років';

  ctx.fillStyle = borderColor;
  ctx.font = '700 34px Manrope, system-ui, sans-serif';
  ctx.fillText(ageUnit, tx + aw + 16, ageValY - 6);

  // Sensitive data block (Birth Date + Numeric ID) — blurred when blocked!
  ctx.save();
  if (isBlocked) {
    ctx.filter = 'blur(12px)';
  }

  const birthLabelY = ageValY + 68;
  ctx.fillStyle = '#8B97AD';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(passport.birthMode === 'date' ? 'ДАТА НАРОДЖЕННЯ' : 'ДАТА ЗАПИСУ', tx, birthLabelY);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(birthLabel, tx, birthLabelY + 46);

  // Main Passport Bottom Row (Numeric ID in bottom-right)
  const mainBottomY = hasApprovedLicense ? 696 : H - 96;

  if (!hasApprovedLicense) {
    drawDashedLine(ctx, 54, mainBottomY - 82, W - 54, 'rgba(29, 233, 182, 0.25)');
  }

  if (options?.photoWarning && !isBlocked) {
    ctx.fillStyle = '#FB923C';
    ctx.font = '700 24px Manrope, system-ui, sans-serif';
    ctx.fillText('ПОТРІБНО ЗМІНИТИ ФОТО', 58, mainBottomY + 14);
  } else {
    ctx.fillStyle = '#8B97AD';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText('ВИДАНО', 58, mainBottomY - 12);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText(
      passport.createdAt ? new Date(passport.createdAt).toLocaleDateString('uk-UA') : '—',
      58,
      mainBottomY + 26
    );
  }

  // Numeric Passport ID bottom-right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8B97AD';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText('ID ПАСПОРТА', W - 58, mainBottomY - 18);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 58px "JetBrains Mono", monospace';
  ctx.fillText(String(passport.id), W - 58, mainBottomY + 34);
  ctx.textAlign = 'left';

  ctx.restore();

  // COMBINED DRIVER LICENSES SECTION (1..3 licenses on same single image, shared photo!)
  if (hasApprovedLicense) {
    const stripY = 758;
    drawDashedLine(
      ctx,
      54,
      stripY,
      W - 54,
      isBlocked ? 'rgba(239,68,68,0.4)' : 'rgba(29, 233, 182, 0.55)'
    );

    ctx.save();
    if (isBlocked) {
      ctx.filter = 'blur(12px)';
    }

    if (approvedLicenses.length === 1) {
      const dl = approvedLicenses[0];
      const vBoxX = 58;
      const vBoxY = stripY + 38;
      const vBoxW = 190;
      const vBoxH = 148;
      drawRoundedRect(ctx, vBoxX, vBoxY, vBoxW, vBoxH, 22);
      ctx.fillStyle = '#141C2B';
      ctx.fill();
      ctx.strokeStyle = 'rgba(29, 233, 182, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const vImg = await loadImage(getVehicleDataUrl(dl.vehicleType, borderColor));
      if (vImg) {
        ctx.drawImage(vImg, vBoxX + 18, vBoxY + 26, vBoxW - 36, vBoxH - 52);
      }

      const lx = 282;
      ctx.fillStyle = borderColor;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('ВОДІЙСЬКІ ПРАВА', lx, stripY + 66);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px Manrope, system-ui, sans-serif';
      ctx.fillText(dl.vehicleLabel, lx, stripY + 118);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 22px Manrope, system-ui, sans-serif';
      ctx.fillText(`Власник: ${dl.holderName || fullName}`, lx, stripY + 162);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#8B97AD';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('ID ПОСВІДЧЕННЯ', W - 58, stripY + 96);
      ctx.fillStyle = borderColor;
      ctx.font = '800 44px "JetBrains Mono", monospace';
      ctx.fillText(dl.licenseId, W - 58, stripY + 146);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = borderColor;
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(`ВОДІЙСЬКІ ПРАВА (${approvedLicenses.length}/3)`, 58, stripY + 34);

      for (let i = 0; i < approvedLicenses.length; i++) {
        const dl = approvedLicenses[i];
        const ry = stripY + 52 + i * 124;
        drawRoundedRect(ctx, 54, ry, W - 108, 108, 20);
        ctx.fillStyle = '#141C2B';
        ctx.fill();
        ctx.strokeStyle = 'rgba(29, 233, 182, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        const vImg = await loadImage(getVehicleDataUrl(dl.vehicleType, borderColor));
        if (vImg) {
          ctx.drawImage(vImg, 74, ry + 18, 120, 72);
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 32px Manrope, system-ui, sans-serif';
        ctx.fillText(dl.vehicleLabel, 218, ry + 48);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 20px Manrope, system-ui, sans-serif';
        ctx.fillText(`Власник: ${dl.holderName || fullName}`, 218, ry + 82);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#8B97AD';
        ctx.font = '600 16px "JetBrains Mono", monospace';
        ctx.fillText('ID ПОСВІДЧЕННЯ', W - 76, ry + 42);
        ctx.fillStyle = borderColor;
        ctx.font = '800 34px "JetBrains Mono", monospace';
        ctx.fillText(dl.licenseId, W - 76, ry + 84);
        ctx.textAlign = 'left';
      }
    }

    ctx.restore();
  }

  // Big Red Lock Overlay when account is blocked
  if (isBlocked) {
    drawRedLockOverlay(ctx, W, H);
  }

  return canvas.toDataURL('image/png');
}

export async function renderDocumentCanvasDataUrl(
  passport: PassportData,
  doc: IssuedDocument,
  fieldLabels: Record<string, string>,
  options?: { yearOverride?: number; photoWarning?: boolean }
): Promise<string> {
  const W = 920;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const now = options?.yearOverride
    ? new Date(options.yearOverride, new Date().getMonth(), new Date().getDate())
    : new Date();
  const age = computeCurrentAge(
    passport.birthMode,
    passport.birthDate,
    passport.baseAge,
    passport.createdYear,
    now
  );

  const accent = options?.photoWarning ? '#F97316' : doc.accentColor || '#1DE9B6';

  drawRoundedRect(ctx, 0, 0, W, H, 34);
  ctx.fillStyle = '#0F1420';
  ctx.fill();
  drawRoundedRect(ctx, 3, 3, W - 6, H - 6, 32);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  const px = 44;
  const py = 46;
  const pw = 210;
  const ph = 276;
  ctx.save();
  drawRoundedRect(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = '#182032';
  ctx.fill();
  ctx.clip();
  const img = await loadImage(doc.photoDataUrl || passport.photoDataUrl);
  if (img) drawCoverImage(ctx, img, px, py, pw, ph);
  ctx.restore();

  const tx = 294;
  ctx.fillStyle = accent;
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(doc.title.toUpperCase(), tx, 78);

  drawDashedLine(ctx, tx, 100, W - 44, 'rgba(29,233,182,0.3)');

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 36px Manrope, system-ui, sans-serif';
  ctx.fillText(`${passport.firstName} ${passport.lastName}`.trim(), tx, 152);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`ВІК: ${age}  ·  ID: ${passport.id}`, tx, 194);

  let fieldY = 250;
  for (const [k, v] of Object.entries(doc.values || {}).slice(0, 3)) {
    const label = fieldLabels[k] || k;
    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(label, tx, fieldY);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 26px Manrope, system-ui, sans-serif';
    ctx.fillText(v || '—', tx, fieldY + 32);
    fieldY += 68;
  }

  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
