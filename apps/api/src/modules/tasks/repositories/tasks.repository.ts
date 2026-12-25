import { PrismaService } from "@/common/prisma/prisma.service";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { UpdateTaskRequest, type CreateTaskRequest } from '@teamflow/types'
import { taskDetailSelect, taskListSelect } from '../types/tasks.types';

@Injectable()
export class TasksRepository {
	constructor(private readonly prisma: PrismaService) {}

	async getAll() {
		return this.prisma.task.findMany({ select: taskListSelect });
	}

	async getAllByProject(projectId: string) {
		return this.prisma.task.findMany({
			where: { projectId },
			select: taskListSelect,
		});
	}

	findProjectId(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: { projectId: true, boards: { select: { boardId: true } } },
		});
	}

	// What update() needs to see before saving: the project, current board, and the
	// fields whose changes are logged.
	findForUpdate(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: {
				projectId: true,
				title: true,
				dueDate: true,
				userId: true,
				description: true,
				parentId: true,
				assignee: { select: { id: true, firstName: true, lastName: true } },
				parent: { select: { id: true, ticketNumber: true, title: true } },
				subtasks: { select: { id: true, ticketNumber: true, title: true } },
				boards: { select: { boardId: true } },
			},
		});
	}

	// Tasks of this project by id, for naming parent and subtask changes in the log.
	findRefsInProject(taskIds: string[], projectId: string) {
		return this.prisma.task.findMany({
			where: { id: { in: taskIds }, projectId },
			select: { id: true, ticketNumber: true, title: true },
		});
	}

	findPersonById(userId: string) {
		return this.prisma.user.findUnique({
			where: { id: userId },
			select: { id: true, firstName: true, lastName: true },
		});
	}

	findParentId(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: { parentId: true },
		});
	}

	countInProject(taskIds: string[], projectId: string) {
		return this.prisma.task.count({
			where: { id: { in: taskIds }, projectId },
		});
	}

	async getOne(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: taskDetailSelect,
		});
	}

	async create(
		data: CreateTaskRequest,
		creatorId: string,
		placement: { boardId: string; position: number },
		ticketNumber: string,
		// Runs in the same transaction, so a log row can't outlive a failed create.
		onCreated?: (tx: Prisma.TransactionClient, taskId: string) => Promise<void>,
	) {
		return this.prisma.$transaction(async (tx) => {
			const task = await tx.task.create({
				data: {
					ticketNumber,
					title: data.title,
					description: data.description,
					dueDate: data.dueDate ?? null,
					timeLogged: data.timeLogged ?? 0,
					userId: data.userId,
					reporterId: data.reporterId ?? creatorId,
					parentId: data.parentId,
					subtasks: data.subtasks?.length
						? { connect: data.subtasks.map((id) => ({ id })) }
						: undefined,
					createdBy: creatorId,
					projectId: data.projectId,
					boards: {
						create: { boardId: placement.boardId, position: placement.position },
					},
				}
			})

			await onCreated?.(tx, task.id);

			return task;
		});
	}

	async update(
		taskId: string,
		data: UpdateTaskRequest,
		// Runs in the same transaction, so the log and the change commit together.
		onUpdated?: (tx: Prisma.TransactionClient) => Promise<void>,
	) {
		return this.prisma.$transaction(async (tx) => {
			const task = await tx.task.update({
				where: {
					id: taskId,
				},
				data: {
					title: data.title,
					description: data.description,
					dueDate: data.dueDate ?? null,
					timeLogged: data.timeLogged,
					userId: data.userId ?? null,
					reporterId: data.reporterId,
					parentId: data.parentId ?? null,
					// Omitted leaves the children alone; an array (even empty) replaces them.
					subtasks: data.subtasks
						? { set: data.subtasks.map((id) => ({ id })) }
						: undefined,
				}
			})

			await onUpdated?.(tx);

			return task;
		});
	}
}