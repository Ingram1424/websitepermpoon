import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canViewAllProjects, canViewCosts, isAdminRole } from '@/lib/roles';
import { documentAccessWhere, projectAccessWhere, redactFinancialData } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

const IN_PROGRESS_STATUSES = new Set(['DRAFT', 'IN_PROGRESS', 'PENDING_REVIEW']);
const COMPLETED_STATUSES = new Set(['APPROVED', 'SENT', 'ACCEPTED']);

export async function GET(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const requestedUser = new URL(request.url).searchParams.get('user');
  const filteredUserId = requestedUser === 'me'
    ? currentUser.userId
    : isAdminRole(currentUser.role) && requestedUser && requestedUser !== 'all'
      ? requestedUser
      : null;
  const baseDocWhere = documentAccessWhere(currentUser);
  const documentWhere = filteredUserId
    ? { AND: [baseDocWhere, { createdById: filteredUserId }] }
    : baseDocWhere;
  const showCosts = canViewCosts(currentUser.role);

  const [
    matchingDocsForTotals,
    allAdminDocsForBreakdown,
    totalProjects,
    totalCustomers,
    recentDocs,
  ] = await Promise.all([
    prisma.document.findMany({
      where: documentWhere,
      select: {
        id: true,
        status: true,
        revisions: {
          orderBy: { revisionNumber: 'desc' },
          take: 1,
          select: { grandTotal: true },
        },
      },
    }),
    isAdminRole(currentUser.role)
      ? prisma.document.findMany({
          where: baseDocWhere,
          select: {
            id: true,
            status: true,
            createdById: true,
            createdBy: { select: { id: true, name: true, username: true, role: true } },
            revisions: {
              orderBy: { revisionNumber: 'desc' },
              take: 1,
              select: { grandTotal: true },
            },
          },
        })
      : Promise.resolve([]),
    prisma.project.count({ where: projectAccessWhere(currentUser) }),
    prisma.customer.count({
      where: canViewAllProjects(currentUser.role)
        ? {}
        : currentUser.role === 'customer' && currentUser.customerId
          ? {
              OR: [
                { id: currentUser.customerId },
                { projects: { some: { members: { some: { userId: currentUser.userId } } } } },
              ],
            }
          : { projects: { some: { members: { some: { userId: currentUser.userId } } } } },
    }),
    prisma.document.findMany({
      where: documentWhere,
      take: 10,
      orderBy: { updatedAt: 'desc' },
      include: {
        project: { select: { id: true, name: true, projectCode: true } },
        customer: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true, username: true } },
        updatedBy: { select: { id: true, name: true, username: true } },
        revisions: {
          orderBy: { revisionNumber: 'desc' },
          take: 1,
          select: {
            id: true,
            revisionCode: true,
            grandTotal: true,
            documentDate: true,
          },
        },
      },
    }),
  ]);

  let totalDocs = 0;
  let inProgressDocs = 0;
  let completedDocs = 0;
  let totalAmount = 0;
  let inProgressAmount = 0;
  let completedAmount = 0;

  for (const doc of matchingDocsForTotals) {
    totalDocs += 1;
    const amt = showCosts ? Number(doc.revisions?.[0]?.grandTotal || 0) : 0;
    if (doc.status !== 'CANCELLED' && doc.status !== 'REJECTED') {
      totalAmount += amt;
    }
    if (IN_PROGRESS_STATUSES.has(doc.status)) {
      inProgressDocs += 1;
      inProgressAmount += amt;
    }
    if (COMPLETED_STATUSES.has(doc.status)) {
      completedDocs += 1;
      completedAmount += amt;
    }
  }

  let staffBreakdown: Array<{
    userId: string;
    name: string;
    username: string;
    role: string;
    totalCount: number;
    inProgressCount: number;
    completedCount: number;
    totalAmount: number;
    completedAmount: number;
  }> = [];

  if (isAdminRole(currentUser.role)) {
    const allUsers = await prisma.user.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, username: true, role: true },
    });
    const map = new Map<string, (typeof staffBreakdown)[number]>();
    for (const u of allUsers) {
      map.set(u.id, {
        userId: u.id,
        name: u.name,
        username: u.username,
        role: u.role,
        totalCount: 0,
        inProgressCount: 0,
        completedCount: 0,
        totalAmount: 0,
        completedAmount: 0,
      });
    }
    for (const doc of allAdminDocsForBreakdown) {
      const uid = doc.createdById;
      if (!uid) continue;
      let entry = map.get(uid);
      if (!entry && doc.createdBy) {
        entry = {
          userId: uid,
          name: doc.createdBy.name,
          username: doc.createdBy.username,
          role: doc.createdBy.role,
          totalCount: 0,
          inProgressCount: 0,
          completedCount: 0,
          totalAmount: 0,
          completedAmount: 0,
        };
        map.set(uid, entry);
      }
      if (!entry) continue;
      const amt = Number(doc.revisions?.[0]?.grandTotal || 0);
      entry.totalCount += 1;
      if (doc.status !== 'CANCELLED' && doc.status !== 'REJECTED') {
        entry.totalAmount += amt;
      }
      if (IN_PROGRESS_STATUSES.has(doc.status)) entry.inProgressCount += 1;
      if (COMPLETED_STATUSES.has(doc.status)) {
        entry.completedCount += 1;
        entry.completedAmount += amt;
      }
    }
    staffBreakdown = Array.from(map.values()).map((x) => ({
      ...x,
      totalAmount: Math.round(x.totalAmount * 100) / 100,
      completedAmount: Math.round(x.completedAmount * 100) / 100,
    }));
  }

  return NextResponse.json({
    stats: {
      total: totalDocs,
      inProgress: inProgressDocs,
      completed: completedDocs,
      totalAmount: Math.round(totalAmount * 100) / 100,
      inProgressAmount: Math.round(inProgressAmount * 100) / 100,
      completedAmount: Math.round(completedAmount * 100) / 100,
      totalProjects,
      totalCustomers,
    },
    ...(isAdminRole(currentUser.role) ? { staffBreakdown } : {}),
    recentDocs: redactFinancialData(recentDocs, currentUser.role),
  });
}
