import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupMemberUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useUpdateMember() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateMember'],
    mutationFn: ({ id, memberId, body }) =>
      axiosPrivate.patch(groupMemberUrl(id, memberId), body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => queryClient.setQueryData(queryKeys.group(group._id), group),
  });
}
