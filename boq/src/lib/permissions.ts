import {
  canViewAllProjects,
  type Role,
} from './roles';

export interface PermissionUser {
  userId: string;
  role: Role | string;
  customerId?: string | null;
}

export function projectAccessWhere(user: PermissionUser): Record<string, unknown> {
  if (canViewAllProjects(user.role)) return {};
  return { members: { some: { userId: user.userId } } };
}

export function documentAccessWhere(user: PermissionUser): Record<string, unknown> {
  if (canViewAllProjects(user.role)) return {};
  return { documentType: 'BOQ', project: { is: { members: { some: { userId: user.userId } } } } };
}

export function redactFinancialData<T>(value: T, role: string): T {
  const redact = (current: unknown): unknown => {
    if (Array.isArray(current)) return current.map(redact);
    if (!current || typeof current !== 'object' || current instanceof Date) return current;

    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(current)) {
      if (key === 'snapshotData') continue;
      result[key] = redact(child);
    }
    return result;
  };

  return redact(value) as T;
}
