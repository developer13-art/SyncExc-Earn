import { prisma } from '../db/prisma';
import { NotFoundError } from '../middleware/errorHandler';
import type {
  SupportTicketSummary,
  SupportMessageSummary,
  SupportTicketStatus,
} from '@syncexc/shared';

export async function createTicket(input: {
  userId: string;
  category: string;
  subject: string;
  message: string;
}): Promise<SupportTicketSummary> {
  const ticket = await prisma.supportTicket.create({
    data: {
      userId: input.userId,
      category: input.category,
      subject: input.subject,
      messages: {
        create: {
          senderId: input.userId,
          senderRole: 'user',
          body: input.message,
        },
      },
    },
  });
  return {
    id: ticket.id,
    category: ticket.category,
    subject: ticket.subject,
    status: ticket.status as SupportTicketStatus,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

export async function listUserTickets(userId: string): Promise<SupportTicketSummary[]> {
  const tickets = await prisma.supportTicket.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  });
  return tickets.map((t) => ({
    id: t.id,
    category: t.category,
    subject: t.subject,
    status: t.status as SupportTicketStatus,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }));
}

export async function getTicketWithMessages(
  ticketId: string,
  userId: string
): Promise<{ ticket: SupportTicketSummary; messages: SupportMessageSummary[] }> {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  if (!ticket || ticket.userId !== userId) throw new NotFoundError('Ticket not found');

  return {
    ticket: {
      id: ticket.id,
      category: ticket.category,
      subject: ticket.subject,
      status: ticket.status as SupportTicketStatus,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
    },
    messages: ticket.messages.map((m) => ({
      id: m.id,
      senderRole: m.senderRole as SupportMessageSummary['senderRole'],
      body: m.body,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function replyToTicket(input: {
  ticketId: string;
  senderId: string;
  senderRole: 'user' | 'support' | 'admin';
  body: string;
}): Promise<void> {
  const ticket = await prisma.supportTicket.findUnique({ where: { id: input.ticketId } });
  if (!ticket) throw new NotFoundError('Ticket not found');

  await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: {
      messages: {
        create: {
          senderId: input.senderId,
          senderRole: input.senderRole,
          body: input.body,
        },
      },
    },
  });
}

export async function adminListTickets(input: {
  page: number;
  pageSize: number;
  status?: string;
}): Promise<{ items: any[]; total: number }> {
  const where: Record<string, unknown> = {};
  if (input.status) where.status = input.status;

  const [tickets, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      include: { user: true },
      orderBy: { updatedAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    prisma.supportTicket.count({ where }),
  ]);

  return {
    items: tickets.map((t) => ({
      id: t.id,
      userEmail: t.user.email,
      category: t.category,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    total,
  };
}

export async function adminUpdateTicketStatus(
  ticketId: string,
  status: SupportTicketStatus,
  adminUserId: string
): Promise<void> {
  await prisma.supportTicket.update({
    where: { id: ticketId },
    data: { status },
  });
  await prisma.auditLog.create({
    data: {
      actorUserId: adminUserId,
      action: 'support.ticket_updated',
      affectedRecord: ticketId,
      metadata: { status },
    },
  });
}