import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupMeUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useUpdateGroupMember() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateGroupMember'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.patch(groupMeUrl(id), body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => queryClient.setQueryData(queryKeys.group(group._id), group),
  });
}
