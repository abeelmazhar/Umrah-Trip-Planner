import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useDeleteGroup() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteGroup'],
    mutationFn: (id) => axiosPrivate.delete(groupUrl(id)),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.group(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    },
  });
}
