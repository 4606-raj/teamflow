import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TasksRepository } from './repositories/tasks.repository';
import { UpdateTaskRequest, type CreateTaskRequest, type MoveTaskRequest, type TaskActivityEvent, type TaskActivityRef } from '@teamflow/types'
import { BoardsService } from '../boards/boards.service';
import { TaskMapper } from './mappers/task-response.mapper';
import { TaskActivityService } from '../task-activity/task-activity.service';
import { ProjectRepository } from '../projects/repositories/projects.respository';

@Injectable()
export class TasksService {
	constructor(
		private readonly tasksRepo: TasksRepository,
		private readonly boardsService: BoardsService,
		private readonly projectsRepo: ProjectRepository,
		private readonly activity: TaskActivityService,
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
		
		return this.tasksRepo.create(data, creatorId, placement, ticketNumber, (tx, taskId) =>
			this.activity.record(taskId, creatorId, { action: 'TASK_CREATED' }, tx),
		);
	}

	// `taskId` comes from the route; the id in the body is ignored.
	async update(taskId: string, data: UpdateTaskRequest, userId: string) {
		const task = await this.tasksRepo.findForUpdate(taskId);

		if (!task) {
			throw new NotFoundException('Task not found');
		}

		await this.boardsService.assertMember(task.projectId, userId);
		await this.assertValidHierarchy(taskId, task.projectId, data);

		// Built before anything is saved, so a bad request can't leave a half-applied update.
		const events = await this.describeChanges(task, data);

		// Only move when the board actually changes, otherwise a plain edit would reorder the task.
		if (data.boardId && !task.boards.some((b) => b.boardId === data.boardId)) {
			// Position past the end: moveTask clamps it to the last slot of the target board.
			await this.move(taskId, { boardId: data.boardId, position: Number.MAX_SAFE_INTEGER }, userId);
		}

		return this.tasksRepo.update(taskId, data, (tx) =>
			this.activity.recordMany(taskId, userId, events, tx),
		);
	}

	// Activity entries for the fields this save really changes. Status is logged by move().
	private async describeChanges(
		task: NonNullable<Awaited<ReturnType<TasksRepository['findForUpdate']>>>,
		data: UpdateTaskRequest,
	): Promise<TaskActivityEvent[]> {
		const events: TaskActivityEvent[] = [];

		// The repository saves a missing userId as "unassigned", so compare the same way.
		const assigneeId = data.userId ?? null;

		if (assigneeId !== task.userId) {
			const next = assigneeId ? await this.tasksRepo.findPersonById(assigneeId) : null;

			if (assigneeId && !next) {
				throw new BadRequestException('Assignee not found');
			}

			events.push({
				action: 'ASSIGNEE_CHANGED',
				metadata: {
					from: task.assignee ? this.toRef(task.assignee) : null,
					to: next ? this.toRef(next) : null,
				},
			});
		}

		// An omitted description is left alone by the repository, so it is not a change.
		if (data.description !== undefined && data.description !== (task.description ?? '').trim()) {
			events.push({ action: 'DESCRIPTION_UPDATED' });
		}

		if (data.title !== task.title) {
			events.push({ action: 'TITLE_CHANGED', metadata: { from: task.title, to: data.title } });
		}

		// Saved as `data.dueDate ?? null`, so an omitted date clears it. Dates compare by value.
		const dueDate = data.dueDate ?? null;

		if ((dueDate?.getTime() ?? null) !== (task.dueDate?.getTime() ?? null)) {
			events.push({
				action: 'DUE_DATE_CHANGED',
				metadata: { from: task.dueDate?.toISOString() ?? null, to: dueDate?.toISOString() ?? null },
			});
		}

		// Saved as `data.parentId ?? null`, so an omitted parent removes it.
		const parentId = data.parentId ?? null;

		// An omitted `subtasks` leaves the children alone; an array (even empty) replaces them.
		const currentIds = new Set(task.subtasks.map((child) => child.id));
		const addedIds = (data.subtasks ?? []).filter((id) => !currentIds.has(id));
		const removed = data.subtasks
			? task.subtasks.filter((child) => !data.subtasks!.includes(child.id))
			: [];

		// One query names the new parent and every added subtask (hierarchy is already validated).
		const lookupIds = [...addedIds, ...(parentId && parentId !== task.parentId ? [parentId] : [])];
		const found = new Map(
			(lookupIds.length ? await this.tasksRepo.findRefsInProject(lookupIds, task.projectId) : []).map(
				(ref) => [ref.id, ref],
			),
		);

		if (parentId !== task.parentId) {
			const next = parentId ? found.get(parentId) : null;

			if (parentId && !next) {
				throw new BadRequestException('Parent task not found');
			}

			events.push({
				action: 'PARENT_CHANGED',
				metadata: {
					from: task.parent ? this.toTaskRef(task.parent) : null,
					to: next ? this.toTaskRef(next) : null,
				},
			});
		}

		if (addedIds.length || removed.length) {
			events.push({
				action: 'SUBTASKS_CHANGED',
				metadata: {
					added: addedIds.flatMap((id) => (found.has(id) ? [this.toTaskRef(found.get(id)!)] : [])),
					removed: removed.map((child) => this.toTaskRef(child)),
				},
			});
		}

		return events;
	}

	private toTaskRef(task: { id: string; ticketNumber: string; title: string }): TaskActivityRef {
		return { id: task.id, name: `${task.ticketNumber} · ${task.title}` };
	}

	private toRef(person: { id: string; firstName: string | null; lastName: string | null }): TaskActivityRef {
		return {
			id: person.id,
			name: [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unknown user',
		};
	}

	// Parent and subtasks must belong to the task's project and must not form a loop.
	private async assertValidHierarchy(taskId: string, projectId: string, data: UpdateTaskRequest) {
		const subtasks = new Set(data.subtasks);
		const linked = new Set(subtasks);

		if (data.parentId) {
			linked.add(data.parentId);
		}

		if (linked.has(taskId)) {
			throw new BadRequestException('A task cannot be its own parent or subtask');
		}

		if (linked.size && (await this.tasksRepo.countInProject([...linked], projectId)) !== linked.size) {
			throw new BadRequestException('Parent and subtasks must be tasks of the same project');
		}

		// Walk up from the new parent: neither this task nor a new subtask may be above it.
		const seen = new Set<string>();
		let current: string | null = data.parentId ?? null;

		while (current && !seen.has(current)) {
			if (subtasks.has(current)) {
				throw new BadRequestException('A subtask cannot also be a parent of this task');
			}

			seen.add(current);
			const next: string | null = (await this.tasksRepo.findParentId(current))?.parentId ?? null;

			if (next === taskId) {
				// A current child that this same update removes does not form a loop.
				if (data.subtasks && !subtasks.has(current)) {
					break;
				}

				throw new BadRequestException('A task cannot be moved under its own subtask');
			}

			current = next;
		}
	}

	async move(taskId: string, data: MoveTaskRequest, userId: string) {
		const task = await this.tasksRepo.findProjectId(taskId);

		// Same 404 for a missing task and a task in a project the user can't see.
		if (!task) {
			throw new NotFoundException('Task not found');
		}

		// Logged in the move's own transaction. update() also lands here when the status changes.
		return this.boardsService.moveTask(taskId, task.projectId, data, userId, (tx, change) =>
			this.activity.record(taskId, userId, { action: 'STATUS_CHANGED', metadata: change }, tx),
		);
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
