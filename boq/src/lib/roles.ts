export const ROLES = ['staff', 'admin'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
    staff: 'Staff (พนักงานทั่วไป - สร้างและแก้ไขเอกสาร)',
    admin: 'Admin (ผู้ดูแลระบบ - จัดการสิทธิ์และการตั้งค่า)',
};

export function isRole(value: unknown): value is Role {
    return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/**
 * Create / edit projects & customer records.
 * Both Admin and Staff.
 */
export function canManageProjects(role: string): boolean {
    return role === 'admin' || role === 'staff';
}

/**
 * Delete projects (and customer / location records).
 * Admin only.
 */
export function canDeleteProjects(role: string): boolean {
    return role === 'admin';
}

/**
 * Manage all user accounts, roles, suspensions & deletions.
 * Admin only.
 */
export function canManageUsers(role: string): boolean {
    return role === 'admin';
}

/**
 * Create / edit / print / compare BOQ & quotation documents and templates.
 * Both Admin and Staff.
 */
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

/**
 * Admin-only operations: company settings, logo/signature, sequences, backups, password reveal vault, per-staff dashboard filter.
 */
export function canManageCompanySettings(role: string): boolean {
    return role === 'admin';
}
