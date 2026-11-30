import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupMemberUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useRemoveGroupMember() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['removeGroupMember'],
    mutationFn: ({ id, memberId }) => axiosPrivate.delete(groupMemberUrl(id, memberId)),
    onSuccess: (_data, { id }) => queryClient.invalidateQueries({ queryKey: queryKeys.group(id) }),
  });
}
