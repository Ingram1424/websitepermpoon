import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canManageProjects } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageProjects(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ PM เท่านั้นที่สามารถกำหนดทีมงานโครงการได้' }, { status: 403 });
    }

    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        members: {
          include: {
            user: {
              select: { id: true, username: true, name: true, role: true, isActive: true },
            },
          },
        },
      },
    });
    if (!project) {
      return NextResponse.json({ error: 'ไม่พบโครงการ' }, { status: 404 });
    }

    const users = await prisma.user.findMany({
      where: { isActive: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        customerId: true,
      },
    });

    return NextResponse.json({
      memberIds: project.members.map((m) => m.userId),
      members: project.members,
      users,
    });
  } catch (error) {
    console.error('Get project members error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการโหลดรายชื่อทีมงานโครงการ' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!canManageProjects(currentUser.role)) {
      return NextResponse.json({ error: 'เฉพาะ Admin หรือ PM เท่านั้นที่สามารถกำหนดทีมงานโครงการได้' }, { status: 403 });
    }

    const project = await prisma.project.findUnique({
      where: { id: params.id },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'ไม่พบโครงการ' }, { status: 404 });
    }

    const body = await request.json();
    const rawIds: unknown[] = Array.isArray(body?.memberIds) ? body.memberIds : [];
    const uniqueIds = Array.from(
      new Set(rawIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))
    );

    const validUsers = uniqueIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: uniqueIds } },
          select: { id: true },
        })
      : [];
    const validIds = validUsers.map((u) => u.id);

    await prisma.$transaction(async (tx) => {
      await tx.projectMember.deleteMany({ where: { projectId: params.id } });
      for (const userId of validIds) {
        await tx.projectMember.create({
          data: {
            projectId: params.id,
            userId,
          },
        });
      }
    });

    const members = await prisma.projectMember.findMany({
      where: { projectId: params.id },
      include: {
        user: { select: { id: true, username: true, name: true, role: true } },
      },
    });

    return NextResponse.json({
      success: true,
      memberIds: validIds,
      members,
    });
  } catch (error) {
    console.error('Update project members error:', error);
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดในการบันทึกทีมงานโครงการ' }, { status: 500 });
  }
}
