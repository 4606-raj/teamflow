import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';
import type { TaskActivityEvent } from '@teamflow/types';
import { taskActivitySelect } from '../types/task-activity.types';

@Injectable()
export class TaskActivityRepository {
	constructor(private readonly prisma: PrismaService) {}

	// Pass `tx` to write in the same transaction as the change being logged.
	async createMany(
		taskId: string,
		userId: string,
		events: TaskActivityEvent[],
		tx?: Prisma.TransactionClient,
	) {
		const db = tx ?? this.prisma;

		await db.taskActivity.createMany({
			data: events.map((event) => ({
				taskId,
				userId,
				action: event.action,
				// Events without facts have no `metadata` key; undefined stores NULL.
				metadata: 'metadata' in event ? event.metadata : undefined,
			})),
		});
	}

	// Newest first; `id` breaks ties between events created in the same second.
	findByTask(taskId: string, limit: number) {
		return this.prisma.taskActivity.findMany({
			where: { taskId },
			select: taskActivitySelect,
			orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
			take: limit,
		});
	}

	findTaskProjectId(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: { projectId: true },
		});
	}
}
