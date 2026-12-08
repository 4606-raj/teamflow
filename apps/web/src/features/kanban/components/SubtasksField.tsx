import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/components/ui';

import { TaskTable, type TaskLinkProps } from './TaskTable';

import type { TaskListItem } from '@teamflow/types';

interface SubtasksFieldProps extends TaskLinkProps {
  id?: string;
  tasks: TaskListItem[];
  value: string[];
  onChange: (value: string[]) => void;
}

export function SubtasksField({ id, tasks, value, onChange, onOpen, canOpen }: SubtasksFieldProps) {
  const selected = value
    .map((taskId) => tasks.find((task) => task.id === taskId))
    .filter((task): task is TaskListItem => Boolean(task));
  const available = tasks
    .filter((task) => !value.includes(task.id))
    .map((task) => ({ value: task.id, label: `${task.ticketNumber} · ${task.title}` }));

  return (
    <div className="space-y-3">
      <Select
        items={available}
        // Always empty: picking an option moves it into the table below.
        value={null}
        onValueChange={(taskId) => taskId && onChange([...value, taskId])}
      >
        <SelectTrigger id={id} className="w-full data-[size=default]:h-11" disabled={available.length === 0}>
          <SelectValue placeholder={available.length ? 'Add a subtask' : 'No more tasks to add'} />
        </SelectTrigger>
        <SelectContent>
          {available.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {selected.length > 0 && (
        <TaskTable
          tasks={selected}
          onOpen={onOpen}
          canOpen={canOpen}
          onRemove={(taskId) => onChange(value.filter((id) => id !== taskId))}
        />
      )}
    </div>
  );
}
