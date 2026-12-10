export const ROLES = ['admin', 'staff'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  staff: 'Staff',
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function canManageProjects(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canDeleteProjects(role: string): boolean {
  return role === 'admin';
}

export function canManageUsers(role: string): boolean {
  return role === 'admin';
}

export function canManageDocuments(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canViewCosts(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canViewProfit(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canViewAllProjects(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canViewAllDocumentTypes(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canViewCustomerDirectory(role: string): boolean {
  return role === 'admin' || role === 'staff';
}

export function canManageCompanySettings(role: string): boolean {
  return role === 'admin';
}
