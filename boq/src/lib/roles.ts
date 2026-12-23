export const ROLES = ['staff', 'admin_project', 'admin'] as const;

export type Role = (typeof ROLES)[number];

export const ADMIN_ROLES: readonly Role[] = ['admin', 'admin_project'] as const;

export const ROLE_LABELS: Record<Role, string> = {
    staff: 'Staff พนักงานทั่วไป สร้างและแก้ไขเอกสาร',
    admin_project: 'Admin Project ผู้ดูแลโครงการ (สิทธิ์เทียบเท่า Admin)',
    admin: 'Admin ผู้ดูแลระบบ จัดการสิทธิ์และการตั้งค่า',
};

export function isRole(value: unknown): value is Role {
    return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/**
 * Returns true for both `admin` and `admin_project` (identical admin-level permissions).
 */
export function isAdminRole(role?: string | null): boolean {
    return role === 'admin' || role === 'admin_project';
}

/**
 * Create / edit projects & customer records.
 * Admin, Admin Project, and Staff.
 */
export function canManageProjects(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

/**
 * Delete projects (and customer / location records).
 * Admin and Admin Project.
 */
export function canDeleteProjects(role: string): boolean {
    return isAdminRole(role);
}

/**
 * Manage all user accounts, roles, suspensions & deletions.
 * Admin and Admin Project.
 */
export function canManageUsers(role: string): boolean {
    return isAdminRole(role);
}

/**
 * Create / edit / print / compare BOQ & quotation documents and templates.
 * Admin, Admin Project, and Staff.
 */
export function canManageDocuments(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

export function canViewCosts(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

export function canViewProfit(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

export function canViewAllProjects(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

export function canViewAllDocumentTypes(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

export function canViewCustomerDirectory(role: string): boolean {
    return isAdminRole(role) || role === 'staff';
}

/**
 * Admin-only operations: company settings, logo/signature, sequences, backups, password reveal vault, per-staff dashboard filter.
 * Admin and Admin Project.
 */
export function canManageCompanySettings(role: string): boolean {
    return isAdminRole(role);
}
