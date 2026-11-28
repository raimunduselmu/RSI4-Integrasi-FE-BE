import type { FlagStatus, UserRole } from '../types/api.ts';

const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  owner: 'Pemilik Warung',
  customer: 'Pelanggan',
};

const flagStatusLabels: Record<FlagStatus, string> = {
  pending: 'Menunggu',
  resolved: 'Selesai',
  dismissed: 'Diabaikan',
};

const auditActionLabels: Record<string, string> = {
  LOGIN: 'Masuk',
  LOGOUT: 'Keluar',
  CREATE_FLAG: 'Melaporkan review',
  UPDATE_FLAG: 'Memperbarui laporan',
  CREATE_MENU: 'Menambah menu',
  UPDATE_MENU: 'Mengubah menu',
  DELETE_MENU: 'Menghapus menu',
  CREATE_ORDER: 'Membuat pesanan',
  UPDATE_ORDER_STATUS: 'Mengubah status pesanan',
  CREATE_REVIEW: 'Menulis review',
  UPDATE_REVIEW: 'Mengubah review',
  DELETE_REVIEW: 'Menghapus review',
  CREATE_STALL: 'Menambah warung',
  UPDATE_STALL: 'Mengubah warung',
  DELETE_STALL: 'Menghapus warung',
  CREATE_USER: 'Membuat akun',
  UPDATE_USER: 'Mengubah data pengguna',
};

const auditTargetLabels: Record<string, string> = {
  FLAGS: 'Laporan',
  MENU_ITEMS: 'Menu',
  ORDERS: 'Pesanan',
  REVIEWS: 'Review',
  STALLS: 'Warung',
  USERS: 'Pengguna',
};

export function formatRole(role: UserRole): string {
  return roleLabels[role];
}

export function formatFlagStatus(status: FlagStatus): string {
  return flagStatusLabels[status];
}

export function formatAuditAction(action: string): string {
  return auditActionLabels[action] ?? action;
}

export function formatAuditTarget(target: string): string {
  return auditTargetLabels[target] ?? target;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | null): string {
  if (!value) return '-';

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function formatDateOnly(value: string | null): string {
  if (!value) return '-';

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
  }).format(new Date(value));
}

export function formatRating(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
