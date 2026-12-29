import { VehicleOption, VehicleType } from '../types/passport';

export const VEHICLE_OPTIONS: VehicleOption[] = [
  { id: 'bicycle', label: 'Велосипед', code: 'VEL' },
  { id: 'scooter', label: 'Самокат', code: 'SCT' },
  { id: 'motorcycle', label: 'Мотоцикл', code: 'MOTO' },
  { id: 'car', label: 'Машина', code: 'CAR' },
  { id: 'minibus', label: 'Мікроавтобус', code: 'BUS' },
];

export function getVehicleOption(type: VehicleType): VehicleOption {
  return VEHICLE_OPTIONS.find((v) => v.id === type) || VEHICLE_OPTIONS[0];
}

export function getVehicleSvgMarkup(type: VehicleType, stroke = '#1DE9B6'): string {
  switch (type) {
    case 'bicycle':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none">
        <circle cx="28" cy="48" r="16" stroke="${stroke}" stroke-width="4"/>
        <circle cx="92" cy="48" r="16" stroke="${stroke}" stroke-width="4"/>
        <path d="M28 48L48 22H74L92 48M48 22L60 48H28M60 48L79 26M68 20H82M42 18H54" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case 'scooter':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none">
        <circle cx="28" cy="52" r="11" stroke="${stroke}" stroke-width="4"/>
        <circle cx="92" cy="52" r="11" stroke="${stroke}" stroke-width="4"/>
        <path d="M39 52H79L85 18H72M85 18L92 52" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="34" y="45" width="44" height="7" rx="3" fill="${stroke}" opacity="0.35"/>
      </svg>`;
    case 'motorcycle':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none">
        <circle cx="27" cy="48" r="15" stroke="${stroke}" stroke-width="4"/>
        <circle cx="93" cy="48" r="15" stroke="${stroke}" stroke-width="4"/>
        <path d="M27 48L44 30H64L78 22L93 48M44 30L56 44H74L84 32M72 18H84" stroke="#E6EDF5" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M40 30H62L55 24H42Z" fill="${stroke}" opacity="0.6"/>
      </svg>`;
    case 'car':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none">
        <path d="M16 44L24 28C26 24 30 21 35 21H78C83 21 88 24 91 29L102 44V52H16V44Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M34 26H74L84 39H28L34 26Z" fill="${stroke}" opacity="0.28"/>
        <circle cx="34" cy="52" r="11" fill="#0D111A" stroke="${stroke}" stroke-width="4"/>
        <circle cx="88" cy="52" r="11" fill="#0D111A" stroke="${stroke}" stroke-width="4"/>
        <rect x="96" y="38" width="9" height="5" rx="2" fill="#FDE047"/>
      </svg>`;
    case 'minibus':
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 72" fill="none">
        <path d="M14 20C14 17 17 14 20 14H86C91 14 95 17 98 22L108 38V52H14V20Z" fill="#182634" stroke="#E6EDF5" stroke-width="3.5" stroke-linejoin="round"/>
        <rect x="22" y="21" width="18" height="14" rx="2" fill="${stroke}" opacity="0.28"/>
        <rect x="45" y="21" width="18" height="14" rx="2" fill="${stroke}" opacity="0.28"/>
        <path d="M68 21H87L95 35H68V21Z" fill="${stroke}" opacity="0.35"/>
        <circle cx="33" cy="52" r="11" fill="#0D111A" stroke="${stroke}" stroke-width="4"/>
        <circle cx="88" cy="52" r="11" fill="#0D111A" stroke="${stroke}" stroke-width="4"/>
      </svg>`;
  }
}

export function getVehicleDataUrl(type: VehicleType, stroke = '#1DE9B6'): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(getVehicleSvgMarkup(type, stroke))}`;
}
