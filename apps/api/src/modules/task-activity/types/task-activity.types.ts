import { Prisma } from '@prisma/client';

export const taskActivitySelect = {
  id: true,
  taskId: true,
  action: true,
  metadata: true,
  createdAt: true,
  user: {
    select: { id: true, firstName: true, lastName: true, avatar: true },
  },
} satisfies Prisma.TaskActivitySelect;

export type TaskActivityRow = Prisma.TaskActivityGetPayload<{
  select: typeof taskActivitySelect;
}>;
