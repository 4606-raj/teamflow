import { BadRequestException, NotFoundException } from '@nestjs/common';
// @teamflow/types ships as ESM, which Jest's CJS runtime can't load.
jest.mock('@teamflow/types', () => ({
	MAX_BOARDS_PER_PROJECT: 20,
	DEFAULT_BOARD_NAMES: ['Todo', 'In Progress', 'Blocked', 'Done'],
}));

import { TasksService } from './tasks.service';

// These tests drive update() because describeChanges() is private. The activity
// events are read from what update() hands to TaskActivityService.recordMany().

const DUE = '2026-12-31T00:00:00.000Z';

const person = (id: string, firstName: string | null, lastName: string | null) => ({ id, firstName, lastName });
const ref = (id: string, ticketNumber: string, title: string) => ({ id, ticketNumber, title });

// A stored task and the update that changes nothing about it.
function storedTask(overrides: Record<string, unknown> = {}) {
	return {
		projectId: 'p1',
		title: 'Fix login',
		dueDate: new Date(DUE),
		userId: 'u1',
		description: 'Body',
		parentId: null,
		assignee: person('u1', 'Ann', 'Lee'),
		parent: null,
		subtasks: [],
		boards: [{ boardId: 'b1' }],
		...overrides,
	};
}

function sameAs(overrides: Record<string, unknown> = {}) {
	return {
		id: 't1',
		title: 'Fix login',
		description: 'Body',
		dueDate: new Date(DUE),
		userId: 'u1',
		...overrides,
	} as never;
}

describe('TasksService.update activity events', () => {
	let service: TasksService;
	let tasksRepo: Record<string, jest.Mock>;
	let boardsService: Record<string, jest.Mock>;
	let activity: Record<string, jest.Mock>;

	beforeEach(() => {
		tasksRepo = {
			findForUpdate: jest.fn().mockResolvedValue(storedTask()),
			findPersonById: jest.fn(),
			findRefsInProject: jest.fn().mockResolvedValue([]),
			countInProject: jest.fn().mockImplementation(async (ids: string[]) => ids.length),
			findParentId: jest.fn().mockResolvedValue({ parentId: null }),
			// Runs the transaction callback the way the real repository does.
			update: jest.fn().mockImplementation(async (_id, _data, onUpdated) => {
				await onUpdated?.('tx');
				return { id: 't1' };
			}),
		};
		boardsService = {
			assertMember: jest.fn().mockResolvedValue({ role: 'Developer' }),
			moveTask: jest.fn(),
		};
		activity = { recordMany: jest.fn().mockResolvedValue(undefined), record: jest.fn() };

		service = new TasksService(tasksRepo as never, boardsService as never, {} as never, activity as never);
	});

	// Saves `data` and returns the events that were logged with it.
	async function logged(data: never) {
		await service.update('t1', data, 'actor');

		expect(activity.recordMany).toHaveBeenCalledTimes(1);
		const [taskId, userId, events, tx] = activity.recordMany.mock.calls[0];

		expect(taskId).toBe('t1');
		expect(userId).toBe('actor');
		expect(tx).toBe('tx');

		return events;
	}

	describe('no changes', () => {
		it('logs nothing when every field is the same', async () => {
			expect(await logged(sameAs())).toEqual([]);
		});

		it('treats a new Date with the same instant as the same due date', async () => {
			expect(await logged(sameAs({ dueDate: new Date(DUE) }))).toEqual([]);
		});

		it('ignores whitespace around the stored description', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ description: '  Body \n' }));

			expect(await logged(sameAs())).toEqual([]);
		});

		it('treats a stored null description and an empty one as the same', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ description: null }));

			expect(await logged(sameAs({ description: '' }))).toEqual([]);
		});

		it('does not log subtasks that are the same in a different order', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(
				storedTask({ subtasks: [ref('s1', 'TF-2', 'A'), ref('s2', 'TF-3', 'B')] }),
			);

			expect(await logged(sameAs({ subtasks: ['s2', 's1'] }))).toEqual([]);
		});
	});

	describe('title', () => {
		it('logs the old and new title', async () => {
			expect(await logged(sameAs({ title: 'Fix signup' }))).toEqual([
				{ action: 'TITLE_CHANGED', metadata: { from: 'Fix login', to: 'Fix signup' } },
			]);
		});
	});

	describe('description', () => {
		it('logs a change without storing the text', async () => {
			expect(await logged(sameAs({ description: 'New body' }))).toEqual([{ action: 'DESCRIPTION_UPDATED' }]);
		});

		it('does not log an omitted description, which the repository leaves alone', async () => {
			expect(await logged(sameAs({ description: undefined }))).toEqual([]);
		});
	});

	describe('due date', () => {
		it('logs a different date as ISO strings', async () => {
			expect(await logged(sameAs({ dueDate: new Date('2027-01-15T00:00:00.000Z') }))).toEqual([
				{ action: 'DUE_DATE_CHANGED', metadata: { from: DUE, to: '2027-01-15T00:00:00.000Z' } },
			]);
		});

		it('logs an omitted date as cleared, because the repository saves null', async () => {
			expect(await logged(sameAs({ dueDate: undefined }))).toEqual([
				{ action: 'DUE_DATE_CHANGED', metadata: { from: DUE, to: null } },
			]);
		});

		it('logs a first date on a task that had none', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ dueDate: null }));

			expect(await logged(sameAs())).toEqual([
				{ action: 'DUE_DATE_CHANGED', metadata: { from: null, to: DUE } },
			]);
		});

		it('logs nothing when there was no date and none is sent', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ dueDate: null }));

			expect(await logged(sameAs({ dueDate: undefined }))).toEqual([]);
		});
	});

	describe('assignee', () => {
		it('logs the change with both names', async () => {
			tasksRepo.findPersonById.mockResolvedValue(person('u2', 'Bo', null));

			expect(await logged(sameAs({ userId: 'u2' }))).toEqual([
				{
					action: 'ASSIGNEE_CHANGED',
					metadata: { from: { id: 'u1', name: 'Ann Lee' }, to: { id: 'u2', name: 'Bo' } },
				},
			]);
		});

		it('logs an omitted assignee as unassigned, because the repository saves null', async () => {
			expect(await logged(sameAs({ userId: undefined }))).toEqual([
				{ action: 'ASSIGNEE_CHANGED', metadata: { from: { id: 'u1', name: 'Ann Lee' }, to: null } },
			]);
			expect(tasksRepo.findPersonById).not.toHaveBeenCalled();
		});

		it('logs a first assignee on an unassigned task', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ userId: null, assignee: null }));
			tasksRepo.findPersonById.mockResolvedValue(person('u2', null, null));

			expect(await logged(sameAs({ userId: 'u2' }))).toEqual([
				{ action: 'ASSIGNEE_CHANGED', metadata: { from: null, to: { id: 'u2', name: 'Unknown user' } } },
			]);
		});

		it('rejects an unknown assignee before saving or moving anything', async () => {
			tasksRepo.findPersonById.mockResolvedValue(null);

			await expect(service.update('t1', sameAs({ userId: 'ghost', boardId: 'b2' }), 'actor')).rejects.toBeInstanceOf(
				BadRequestException,
			);
			expect(boardsService.moveTask).not.toHaveBeenCalled();
			expect(tasksRepo.update).not.toHaveBeenCalled();
			expect(activity.recordMany).not.toHaveBeenCalled();
		});
	});

	describe('parent task', () => {
		it('logs a newly set parent by ticket number and title', async () => {
			tasksRepo.findRefsInProject.mockResolvedValue([ref('p2', 'TF-9', 'Epic')]);

			expect(await logged(sameAs({ parentId: 'p2' }))).toEqual([
				{ action: 'PARENT_CHANGED', metadata: { from: null, to: { id: 'p2', name: 'TF-9 · Epic' } } },
			]);
			expect(tasksRepo.findRefsInProject).toHaveBeenCalledWith(['p2'], 'p1');
		});

		it('logs an omitted parent as removed, because the repository saves null', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(
				storedTask({ parentId: 'p2', parent: ref('p2', 'TF-9', 'Epic') }),
			);

			expect(await logged(sameAs())).toEqual([
				{ action: 'PARENT_CHANGED', metadata: { from: { id: 'p2', name: 'TF-9 · Epic' }, to: null } },
			]);
		});

		it('logs nothing, and looks nothing up, when the parent is unchanged', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(
				storedTask({ parentId: 'p2', parent: ref('p2', 'TF-9', 'Epic') }),
			);

			expect(await logged(sameAs({ parentId: 'p2' }))).toEqual([]);
			expect(tasksRepo.findRefsInProject).not.toHaveBeenCalled();
		});
	});

	describe('subtasks', () => {
		const existing = [ref('s1', 'TF-2', 'A'), ref('s2', 'TF-3', 'B')];

		it('does not log an omitted list, which leaves the children alone', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ subtasks: existing }));

			expect(await logged(sameAs())).toEqual([]);
		});

		it('logs added subtasks with their names', async () => {
			tasksRepo.findRefsInProject.mockResolvedValue([ref('s3', 'TF-4', 'C')]);

			expect(await logged(sameAs({ subtasks: ['s3'] }))).toEqual([
				{ action: 'SUBTASKS_CHANGED', metadata: { added: [{ id: 's3', name: 'TF-4 · C' }], removed: [] } },
			]);
			expect(tasksRepo.findRefsInProject).toHaveBeenCalledWith(['s3'], 'p1');
		});

		it('logs removed subtasks without any lookup', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ subtasks: existing }));

			expect(await logged(sameAs({ subtasks: ['s1'] }))).toEqual([
				{ action: 'SUBTASKS_CHANGED', metadata: { added: [], removed: [{ id: 's2', name: 'TF-3 · B' }] } },
			]);
			expect(tasksRepo.findRefsInProject).not.toHaveBeenCalled();
		});

		it('logs an empty list as removing every subtask', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ subtasks: existing }));

			const events = await logged(sameAs({ subtasks: [] }));

			expect(events).toHaveLength(1);
			expect(events[0].metadata.removed.map((r: { id: string }) => r.id)).toEqual(['s1', 's2']);
			expect(events[0].metadata.added).toEqual([]);
		});

		it('logs added and removed together as one event', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(storedTask({ subtasks: existing }));
			tasksRepo.findRefsInProject.mockResolvedValue([ref('s3', 'TF-4', 'C')]);

			expect(await logged(sameAs({ subtasks: ['s1', 's3'] }))).toEqual([
				{
					action: 'SUBTASKS_CHANGED',
					metadata: { added: [{ id: 's3', name: 'TF-4 · C' }], removed: [{ id: 's2', name: 'TF-3 · B' }] },
				},
			]);
		});
	});

	describe('several changes in one save', () => {
		it('logs one event per changed field and names parent and subtasks in a single lookup', async () => {
			tasksRepo.findPersonById.mockResolvedValue(person('u2', 'Bo', 'Kim'));
			tasksRepo.findRefsInProject.mockResolvedValue([ref('p2', 'TF-9', 'Epic'), ref('s3', 'TF-4', 'C')]);

			const events = await logged(
				sameAs({ title: 'New title', description: 'New body', userId: 'u2', parentId: 'p2', subtasks: ['s3'] }),
			);

			expect(events.map((e: { action: string }) => e.action)).toEqual([
				'ASSIGNEE_CHANGED',
				'DESCRIPTION_UPDATED',
				'TITLE_CHANGED',
				'PARENT_CHANGED',
				'SUBTASKS_CHANGED',
			]);
			expect(tasksRepo.findRefsInProject).toHaveBeenCalledTimes(1);
		});
	});

	describe('access', () => {
		it('returns 404 for a missing task and logs nothing', async () => {
			tasksRepo.findForUpdate.mockResolvedValue(null);

			await expect(service.update('t1', sameAs(), 'actor')).rejects.toBeInstanceOf(NotFoundException);
			expect(activity.recordMany).not.toHaveBeenCalled();
		});

		it('stops before saving or logging when the user is not a member', async () => {
			boardsService.assertMember.mockRejectedValue(new NotFoundException('Project not found'));

			await expect(service.update('t1', sameAs({ title: 'Other' }), 'actor')).rejects.toBeInstanceOf(
				NotFoundException,
			);
			expect(tasksRepo.update).not.toHaveBeenCalled();
			expect(activity.recordMany).not.toHaveBeenCalled();
		});
	});
});
