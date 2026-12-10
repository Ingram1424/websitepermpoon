export const ROLES = ['admin', 'pm', 'accounting', 'pe', 'tech', 'customer'] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
    admin: 'Admin (ผู้ดูแลระบบ)',
    pm: 'PM (ผู้จัดการโครงการ)',
    accounting: 'Accounting (บัญชี/การเงิน)',
    pe: 'PE (วิศวกรโครงการ)',
    tech: 'Tech (ช่างเทคนิค)',
    customer: 'Customer (ลูกค้า)',
};

export function isRole(value: string): value is Role {
    return (ROLES as readonly string[]).includes(value);
}

/**
 * Create / edit / delete projects & customer records, and assign project members.
 * Table row: "สร้าง / แก้ไข / ลบโครงการ" -> Admin, PM
 */
export function canManageProjects(role: string): boolean {
    return role === 'admin' || role === 'pm';
}

export function canDeleteProjects(role: string): boolean {
    return role === 'admin' || role === 'pm';
}

/**
 * Manage user accounts & permissions (PM cannot modify Admin or reveal passwords).
 * Table row: "จัดการสิทธิ์ผู้ใช้ (Permissions)" -> Admin, PM
 */
export function canManageUsers(role: string): boolean {
    return role === 'admin' || role === 'pm';
}

/**
 * Manage BOQ costs, rates, items, and create/edit/delete documents & templates.
 * Table row: "Cost Management (จัดการต้นทุน / ค่าใช้จ่าย / เรท)" -> Admin, Accounting
 */
export function canManageDocuments(role: string): boolean {
    return role === 'admin' || role === 'accounting';
}

/**
 * View project budgets, unit prices, costs, and document monetary totals.
 * Table row: "ดูมูลค่า / ต้นทุน / ค่าใช้จ่ายโครงการ" -> Admin, PM, Accounting, PE
 */
export function canViewCosts(role: string): boolean {
    return role === 'admin' || role === 'pm' || role === 'accounting' || role === 'pe';
}

/**
 * View profit / overhead breakdown on documents & projects.
 * Table row: "ดูผลกำไร / กำไรสุทธิ" -> Admin, Accounting
 */
export function canViewProfit(role: string): boolean {
    return role === 'admin' || role === 'accounting';
}

/**
 * View all projects without requiring ProjectMember assignment or Customer ownership.
 * Table row: "ขอบเขตโครงการที่เห็น" -> Admin, PM, Accounting = ทุกโครงการ
 */
export function canViewAllProjects(role: string): boolean {
    return role === 'admin' || role === 'pm' || role === 'accounting';
}

/**
 * View contract / quotation (PO) documents in addition to BOQ documents.
 * Table rows: "ดูเอกสาร สัญญา / PO" -> Admin, PM, Accounting, PE;
 *             "ดูเอกสาร BOQ / แบบแปลน" -> All 6 roles
 */
export function canViewAllDocumentTypes(role: string): boolean {
    return role === 'admin' || role === 'pm' || role === 'accounting' || role === 'pe';
}

/**
 * View the full customer & location directory.
 */
export function canViewCustomerDirectory(role: string): boolean {
    return role === 'admin' || role === 'pm' || role === 'accounting';
}

/**
 * Admin-only operations: company settings, logo/signature, sequences, backups, password reveal vault.
 */
export function canManageCompanySettings(role: string): boolean {
    return role === 'admin';
}
