import { z } from 'zod';

// Prisma's @default(cuid()) ids: 'c' + 24 lowercase alphanumerics. zod's built-in cuid() is
// deprecated and far looser (any 9+ char string starting with 'c').
const cuid = (message: string) => z.string().regex(/^c[a-z0-9]{24}$/, message);

export const taskCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Please provide a valid title for the task')
    .max(255, 'Task title is too long'),
  description: z
    .string()
    .trim()
    .max(20000, 'Task description is too long')
    .optional(),
  // Accepts a Date (from date pickers) or an ISO string (from JSON payloads)
  dueDate: z.coerce.date({ message: 'Please provide a valid due date' }).optional(),
  projectId: cuid('Please provide a valid project id'),
  // Assignee (Task.userId); omit for an unassigned task
  userId: cuid('Please provide a valid user id').optional(),
  reporterId: cuid('Please provide a valid reporter').optional(),
  parentId: cuid('Please provide a valid parent task id').optional(),
  boardId: cuid('Please provide a valid board id').optional(),
  timeLogged: z.number().min(0, 'Time logged must be a positive number').optional(),
  subtasks: z.array(z.string().regex(/^c[a-z0-9]{24}$/, 'Please provide a valid subtask id')).optional(),
});

export type CreateTaskInput = z.input<typeof taskCreateSchema>;
export type CreateTaskRequest = z.infer<typeof taskCreateSchema>;

export const taskUpdateSchema = z.object({
  id: cuid('Please provide a valid task id'),
  title: z
    .string()
    .trim()
    .min(3, 'Please provide a valid title for the task')
    .max(255, 'Task title is too long'),
  description: z
    .string()
    .trim()
    .max(20000, 'Task description is too long')
    .optional(),
  // Accepts a Date (from date pickers) or an ISO string (from JSON payloads)
  dueDate: z.coerce.date({ message: 'Please provide a valid due date' }).optional(),
  userId: cuid('Please provide a valid user id').optional(),
  reporterId: cuid('Please provide a valid reporter').optional(),
  parentId: cuid('Please provide a valid parent task id').optional(),
  boardId: cuid('Please provide a valid board id').optional(),
  timeLogged: z.number().min(0, 'Time logged must be a positive number').optional(),
  subtasks: z.array(z.string().regex(/^c[a-z0-9]{24}$/, 'Please provide a valid subtask id')).optional(),
});

export type UpdateTaskInput = z.input<typeof taskUpdateSchema>;
export type UpdateTaskRequest = z.infer<typeof taskUpdateSchema>;

// Moves a task to `position` (0-based) within `boardId`; the task id comes from the route.
export const taskMoveSchema = z.object({
  boardId: cuid('Please provide a valid board id'),
  position: z.number().int('Position must be a whole number').min(0).max(10000),
});

export type MoveTaskInput = z.input<typeof taskMoveSchema>;
export type MoveTaskRequest = z.infer<typeof taskMoveSchema>;


export interface TaskPerson {
  id: string;
  firstName: string | null;
  lastName: string | null;
  avatar: string | null;
}

// Card/list shape: board cards and parent/subtask pickers.
export interface TaskListItem {
  id: string;
  ticketNumber: string;
  title: string;
  projectId: string;
  parentId: string | null;
  dueDate: string | null;
  assignee: TaskPerson | null;
  subtaskCount: number;
}

// A direct child of a task, as listed in its detail.
export type TaskChild = Pick<TaskListItem, 'id' | 'ticketNumber' | 'title' | 'dueDate' | 'assignee'>;

export interface TaskDetail {
  id: string;
  ticketNumber: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  timeLogged: number;
  projectId: string;
  projectName: string;
  boardId: string | null;
  assignee: TaskPerson | null;
  reporter: TaskPerson | null;
  parentId: string | null;
  parent: { id: string; title: string } | null;
  subtasks: TaskChild[];
  createdBy: string;
}
