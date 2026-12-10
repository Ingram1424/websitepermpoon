import {
    canViewAllDocumentTypes,
    canViewAllProjects,
    canViewCosts,
    canViewProfit,
} from './roles';

export interface PermissionUser {
    userId?: string;
    id?: string;
    role: string;
    customerId?: string | null;
}

export function projectAccessWhere(user: PermissionUser): Record<string, unknown> {
    if (canViewAllProjects(user.role)) {
        return {};
    }
    const uid = user.userId ?? user.id ?? '';
    if (user.role === 'customer') {
        if (user.customerId) {
            return {
                OR: [
                    { customerId: user.customerId },
                    { members: { some: { userId: uid } } },
                ],
            };
        }
        return { members: { some: { userId: uid } } };
    }
    return { members: { some: { userId: uid } } };
}

export function documentAccessWhere(user: PermissionUser): Record<string, unknown> {
    const projectScope = projectAccessWhere(user);
    const clauses: Record<string, unknown>[] = [];
    if (Object.keys(projectScope).length > 0) {
        clauses.push({ project: projectScope });
    }
    if (!canViewAllDocumentTypes(user.role)) {
        clauses.push({ documentType: 'BOQ' });
    }
    if (clauses.length === 0) {
        return {};
    }
    return clauses.length === 1 ? clauses[0] : { AND: clauses };
}

const COST_KEYS = new Set([
    'budget',
    'materialPrice',
    'materialAmount',
    'laborPrice',
    'laborAmount',
    'unitPrice',
    'amount',
    'subtotal',
    'discountValue',
    'discountAmount',
    'totalBeforeVat',
    'vatAmount',
    'grandTotal',
    'totalBudget',
    'totalValue',
    'total',
    'thaiBahtText',
]);

const PROFIT_KEYS = new Set(['overheadRate', 'overheadAmount']);

export function redactFinancialData<T>(value: T, role: string): T {
    const showCosts = canViewCosts(role);
    const showProfit = canViewProfit(role);
    if (showCosts && showProfit) {
        return value;
    }

    const visit = (node: unknown): unknown => {
        if (Array.isArray(node)) {
            return node.map(visit);
        }
        if (node && typeof node === 'object') {
            if (node instanceof Date) {
                return node;
            }
            const out: Record<string, unknown> = {};
            for (const [key, val] of Object.entries(node as Record<string, unknown>)) {
                if (!showCosts && (COST_KEYS.has(key) || PROFIT_KEYS.has(key))) {
                    continue;
                }
                if (!showProfit && PROFIT_KEYS.has(key)) {
                    continue;
                }
                out[key] = visit(val);
            }
            return out;
        }
        return node;
    };

    return visit(value) as T;
}
