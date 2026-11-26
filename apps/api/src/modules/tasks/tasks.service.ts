import { Injectable, NotFoundException } from '@nestjs/common';
import { TasksRepository } from './repositories/tasks.repository';
import { UpdateTaskRequest, type CreateTaskRequest, type MoveTaskRequest } from '@teamflow/types'
import { BoardsService } from '../boards/boards.service';
import { TaskMapper } from './mappers/task-response.mapper';
import { ProjectRepository } from '../projects/repositories/projects.respository';

@Injectable()
export class TasksService {
	constructor(
		private readonly tasksRepo: TasksRepository,
		private readonly boardsService: BoardsService,
		private readonly projectsRepo: ProjectRepository,
	) {}

	async getAll(projectId: string) {
		const data = await this.tasksRepo.getAllByProject(projectId);
		return TaskMapper.toListItems(data);
	}

	async getOne(taskId: string) {
		const task = await this.tasksRepo.getOne(taskId);

		if (!task) {
			throw new NotFoundException('Task not found');
		}

		return TaskMapper.toDetail(task);
	}
	
	async create(data: CreateTaskRequest, creatorId: string) {
		const placement = await this.boardsService.resolvePlacementForNewTask(
			data.projectId,
			creatorId,
			data.boardId,
		);

		const ticketNumber = await this.prepareTicketNumber(data.projectId);
		
		return this.tasksRepo.create(data, creatorId, placement, ticketNumber);
	}

	async update(data: UpdateTaskRequest, userId: string) {
		if (data.boardId) {
			const task = await this.tasksRepo.findProjectId(data.id);

			if (!task) {
				throw new NotFoundException('Task not found');
			}

			// Only move when the board actually changes, otherwise a plain edit would reorder the task.
			if (!task.boards.some((b) => b.boardId === data.boardId)) {
				// Position past the end: moveTask clamps it to the last slot of the target board.
				await this.move(data.id, { boardId: data.boardId, position: Number.MAX_SAFE_INTEGER }, userId);
			}
		}

		return this.tasksRepo.update(data);
	}

	async move(taskId: string, data: MoveTaskRequest, userId: string) {
		const task = await this.tasksRepo.findProjectId(taskId);

		// Same 404 for a missing task and a task in a project the user can't see.
		if (!task) {
			throw new NotFoundException('Task not found');
		}

		return this.boardsService.moveTask(taskId, task.projectId, data, userId);
	}
	
	prepareTicketNumber(projectId: string) {
		return this.projectsRepo.getOneNameOnly(projectId).then((project) => {
			if (!project) {
				throw new NotFoundException('Project not found');
			}

			const prefix = project.name
				.toUpperCase()
				.split(/[^A-Z0-9]+/)
				.filter(Boolean)
				.map((word) => word[0])
				.join('')
				.slice(0, 3) + '-';

			return this.tasksRepo.getAll().then((tasks) => {
				const maxTicketNumber = tasks
					.filter((task) => task.projectId === projectId && task.ticketNumber.startsWith(prefix))
					.map((task) => parseInt(task.ticketNumber.slice(prefix.length), 10))
					.reduce((max, current) => Math.max(max, current), 0);

				return `${prefix}${maxTicketNumber + 1}`;
			});
		});
	}
}
