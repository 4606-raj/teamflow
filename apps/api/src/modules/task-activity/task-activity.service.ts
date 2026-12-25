import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { TaskActivityEvent } from '@teamflow/types';
import { BoardsService } from '../boards/boards.service';
import { TaskActivityMapper } from './mappers/task-activity.mapper';
import { TaskActivityRepository } from './repositories/task-activity.repository';

const TIMELINE_LIMIT = 100;

@Injectable()
export class TaskActivityService {
	constructor(
		private readonly activityRepo: TaskActivityRepository,
		private readonly boardsService: BoardsService,
	) {}

	// Callers pass the acting user from the JWT and, when the change itself runs in a
	// transaction, its `tx`, so the log and the change commit or roll back together.
	async record(
		taskId: string,
		userId: string,
		event: TaskActivityEvent,
		tx?: Prisma.TransactionClient,
	) {
		return this.recordMany(taskId, userId, [event], tx);
	}

	// One save can change several fields; each becomes its own row.
	async recordMany(
		taskId: string,
		userId: string,
		events: TaskActivityEvent[],
		tx?: Prisma.TransactionClient,
	) {
		if (!events.length) {
			return;
		}

		await this.activityRepo.createMany(taskId, userId, events, tx);
	}

	async list(taskId: string, userId: string) {
		const task = await this.activityRepo.findTaskProjectId(taskId);

		if (!task) {
			throw new NotFoundException('Task not found');
		}

		// Non-members get the same 404 as a missing task.
		await this.boardsService.assertMember(task.projectId, userId);

		const rows = await this.activityRepo.findByTask(taskId, TIMELINE_LIMIT);

		return TaskActivityMapper.toItems(rows);
	}
}
