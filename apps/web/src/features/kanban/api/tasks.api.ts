import { api } from '@/shared/api/api';
import type {
  CreateTaskInput,
  MoveTaskInput,
  TaskActivityItem,
  TaskDetail,
  TaskListItem,
  UpdateTaskInput,
} from '@teamflow/types';
import type { AxiosResponse } from 'axios';

export const tasksApi = {
  getAll(projectId: string): Promise<AxiosResponse<TaskListItem[]>> {
    return api.get(`/tasks/project/${projectId}`);
  },

  getOne(id: string): Promise<AxiosResponse<TaskDetail>> {
    return api.get(`/tasks/${id}`);
  },

  getActivities(id: string): Promise<AxiosResponse<TaskActivityItem[]>> {
    return api.get(`/tasks/${id}/activities`);
  },

  update(
    id: string,
    data: Omit<UpdateTaskInput, 'id'>,
  ): Promise<AxiosResponse<{ id: string }>> {
    return api.put(`/tasks/${id}`, { ...data, id });
  },

  move(
    id: string,
    data: MoveTaskInput,
  ): Promise<AxiosResponse<{ id: string; boardId: string; position: number }>> {
    return api.put(`/tasks/${id}/move`, data);
  },

  create(data: CreateTaskInput): Promise<AxiosResponse<{ id: string }>> {
    return api.post('/tasks', data);
  },
};
