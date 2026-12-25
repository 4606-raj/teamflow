import { z } from 'zod';

import type { TaskPerson } from './tasks.schema.ts';

// Stable codes stored in task_activities.action. Add a code here; never reword or reuse one.
export const TASK_ACTIVITY_ACTIONS = [
  'TASK_CREATED',
  'STATUS_CHANGED',
  'ASSIGNEE_CHANGED',
  'DESCRIPTION_UPDATED',
  'COMMENT_ADDED',
  'TITLE_CHANGED',
  'DUE_DATE_CHANGED',
  'PARENT_CHANGED',
  'SUBTASKS_CHANGED',
] as const;

export const taskActivityActionSchema = z.enum(TASK_ACTIVITY_ACTIONS);
export type TaskActivityAction = z.infer<typeof taskActivityActionSchema>;

// A board, person or task as named when the event happened, so a later rename or delete
// does not rewrite history. The id is kept for linking and filtering.
const activityRefSchema = z.object({
  id: z.string(),
  name: z.string(),
});
export type TaskActivityRef = z.infer<typeof activityRefSchema>;

// Tasks are named "NW-1 · Title" in refs, the way the task pickers show them.

// One variant per action. `metadata` holds only the facts the sentence needs.
// Never put long text (descriptions, comment bodies) here.
export const taskActivityEventSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('TASK_CREATED') }),
  z.object({
    action: z.literal('STATUS_CHANGED'),
    metadata: z.object({ from: activityRefSchema.nullable(), to: activityRefSchema }),
  }),
  z.object({
    action: z.literal('ASSIGNEE_CHANGED'),
    metadata: z.object({ from: activityRefSchema.nullable(), to: activityRefSchema.nullable() }),
  }),
  z.object({ action: z.literal('DESCRIPTION_UPDATED') }),
  z.object({
    action: z.literal('COMMENT_ADDED'),
    metadata: z.object({ commentId: z.string() }),
  }),
  z.object({
    action: z.literal('TITLE_CHANGED'),
    metadata: z.object({ from: z.string(), to: z.string() }),
  }),
  z.object({
    action: z.literal('DUE_DATE_CHANGED'),
    // ISO strings
    metadata: z.object({ from: z.string().nullable(), to: z.string().nullable() }),
  }),
  z.object({
    action: z.literal('PARENT_CHANGED'),
    metadata: z.object({ from: activityRefSchema.nullable(), to: activityRefSchema.nullable() }),
  }),
  z.object({
    action: z.literal('SUBTASKS_CHANGED'),
    metadata: z.object({ added: z.array(activityRefSchema), removed: z.array(activityRefSchema) }),
  }),
]);
export type TaskActivityEvent = z.infer<typeof taskActivityEventSchema>;

// What the API returns for one timeline entry. The actor is joined from userId at read
// time, so the sentence is built without a stored name.
export type TaskActivityItem = TaskActivityEvent & {
  id: string;
  taskId: string;
  actor: TaskPerson;
  createdAt: string;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-31T00:00:00.000Z" -> "31 Dec, 2026", in the reader's time zone like the rest of the UI.
function formatActivityDate(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

const names = (refs: TaskActivityRef[]) => refs.map((ref) => ref.name).join(', ');

// The sentence without the actor ("moved this from Todo to Done"); the UI puts the actor first.
// The switch has no default on purpose: adding an action above fails the build until it is handled here.
export function describeTaskActivity(event: TaskActivityEvent): string {
  switch (event.action) {
    case 'TASK_CREATED':
      return 'created this task';
    case 'STATUS_CHANGED':
      return event.metadata.from
        ? `moved this from ${event.metadata.from.name} to ${event.metadata.to.name}`
        : `moved this to ${event.metadata.to.name}`;
    case 'ASSIGNEE_CHANGED':
      return event.metadata.to
        ? `assigned this task to ${event.metadata.to.name}`
        : 'unassigned this task';
    case 'DESCRIPTION_UPDATED':
      return 'updated the description';
    case 'COMMENT_ADDED':
      return 'added a comment';
    case 'TITLE_CHANGED':
      return `changed the title from "${event.metadata.from}" to "${event.metadata.to}"`;
    case 'DUE_DATE_CHANGED': {
      const { from, to } = event.metadata;

      if (!to) {
        return from ? `removed the due date (was ${formatActivityDate(from)})` : 'removed the due date';
      }

      return from
        ? `changed the due date from ${formatActivityDate(from)} to ${formatActivityDate(to)}`
        : `set the due date to ${formatActivityDate(to)}`;
    }
    case 'PARENT_CHANGED': {
      const { from, to } = event.metadata;

      if (!to) {
        return from ? `removed the parent task (was ${from.name})` : 'removed the parent task';
      }

      return from
        ? `changed the parent task from ${from.name} to ${to.name}`
        : `set the parent task to ${to.name}`;
    }
    case 'SUBTASKS_CHANGED': {
      const { added, removed } = event.metadata;
      const parts: string[] = [];

      if (added.length) parts.push(`added ${added.length === 1 ? 'subtask' : 'subtasks'} ${names(added)}`);
      if (removed.length) parts.push(`removed ${removed.length === 1 ? 'subtask' : 'subtasks'} ${names(removed)}`);

      return parts.join(' and ') || 'updated the subtasks';
    }
  }
}
