import { PrismaService } from "@/common/prisma/prisma.service";
import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { type CreateCommentRequest, type UpdateCommentRequest } from '@teamflow/types';

@Injectable()
export class CommentsRepository {
	constructor(private readonly prisma: PrismaService) {}

	getAll(taskId: string) {
		return this.prisma.comment.findMany({
			where: { taskId },
			orderBy: { createdAt: 'asc' },
			select: {
				id: true,
				content: true,
				taskId: true,
				userId: true,
				createdAt: true,
				updatedAt: true,
				user: { select: { id: true, firstName: true, lastName: true } },
			},
		});
	}

	findById(id: string) {
		return this.prisma.comment.findUnique({ where: { id } });
	}

	findTaskProjectId(taskId: string) {
		return this.prisma.task.findUnique({
			where: { id: taskId },
			select: { projectId: true },
		});
	}

	async create(
		data: CreateCommentRequest,
		userId: string,
		// Runs in the same transaction, so a log row can't outlive a failed insert.
		onCreated?: (tx: Prisma.TransactionClient, commentId: string) => Promise<void>,
	) {
		return this.prisma.$transaction(async (tx) => {
			const comment = await tx.comment.create({
				data: {
					content: data.content,
					taskId: data.taskId,
					userId,
				},
			});

			await onCreated?.(tx, comment.id);

			return comment;
		});
	}

	async update(data: UpdateCommentRequest) {
		return this.prisma.comment.update({
			where: { id: data.id },
			data: { content: data.content },
		});
	}

	async delete(id: string) {
		return this.prisma.comment.delete({
			where: { id },
		});	
	}
}