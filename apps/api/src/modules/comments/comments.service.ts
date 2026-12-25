import { Injectable, NotFoundException } from '@nestjs/common';
import { CommentsRepository } from './repositories/comments.repository';
import { type CreateCommentRequest, type UpdateCommentRequest } from '@teamflow/types';
import { BoardsService } from '../boards/boards.service';
import { TaskActivityService } from '../task-activity/task-activity.service';

@Injectable()
export class CommentsService {
    constructor(
        private readonly commentsRepo: CommentsRepository,
        private readonly boardsService: BoardsService,
        private readonly activity: TaskActivityService,
    ) {}

    getAll(taskId: string) {
        return this.commentsRepo.getAll(taskId);
    }
    
    // `taskId` comes from the body, so the user must belong to that task's project.
    async create(data: CreateCommentRequest, userId: string) {
        const task = await this.commentsRepo.findTaskProjectId(data.taskId);

        if (!task) {
            throw new NotFoundException('Task not found');
        }

        await this.boardsService.assertMember(task.projectId, userId);

        // The entry stores only the comment id, never its text.
        return this.commentsRepo.create(data, userId, (tx, commentId) =>
            this.activity.record(data.taskId, userId, { action: 'COMMENT_ADDED', metadata: { commentId } }, tx),
        );
    }

    update(data: UpdateCommentRequest) {
        return this.commentsRepo.update(data);
    }

    delete(id: string) {
        return this.commentsRepo.delete(id);
    }
}
