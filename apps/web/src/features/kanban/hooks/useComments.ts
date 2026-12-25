import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { commentsApi } from '../api/comments.api';

export function useCreateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: commentsApi.create,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      queryClient.invalidateQueries({ queryKey: ['tasks', variables.taskId, 'activities'] });
    },
  });
}

export function useGetComments(taskId?: string | null) {

  return useQuery({
    queryKey: ['comments', taskId],
    queryFn: () => commentsApi.getAll(taskId),
    select: data => data.data,
    enabled: !!taskId,
  });
}