import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TaskActivityService } from '../task-activity/task-activity.service';
import { type CreateTaskRequest, type MoveTaskRequest, taskCreateSchema, taskMoveSchema, taskUpdateSchema, type UpdateTaskRequest } from '@teamflow/types'
import { ZodValidationPipe } from '../auth/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
	constructor(
		private readonly tasksService: TasksService,
		private readonly activityService: TaskActivityService,
	) {}

	@Get('project/:projectId')
	async getAll(@Param('projectId') projectId: string) {
		return this.tasksService.getAll(projectId);
	}

	@Get('/:id')
	async getOne(@Param('id') taskId: string) {
		return this.tasksService.getOne(taskId);
	}

	// Newest first; 404 for a missing task or a non-member.
	@Get('/:id/activities')
	getActivities(@CurrentUser() user, @Param('id') taskId: string) {
		return this.activityService.list(taskId, user.userId);
	}
	
	@Post('/')
	create(@CurrentUser() user, @Body(new ZodValidationPipe(taskCreateSchema)) data: CreateTaskRequest) {
		return this.tasksService.create(data, user.userId);
	}

	@Put('/:id/move')
	move(
		@CurrentUser() user,
		@Param('id') taskId: string,
		@Body(new ZodValidationPipe(taskMoveSchema)) data: MoveTaskRequest,
	) {
		return this.tasksService.move(taskId, data, user.userId);
	}

	@Put('/:id')
	async update(
		@CurrentUser() user,
		@Param('id') taskId: string,
		@Body(new ZodValidationPipe(taskUpdateSchema)) data: UpdateTaskRequest,
	) {
		return this.tasksService.update(taskId, data, user.userId);
	}
}
