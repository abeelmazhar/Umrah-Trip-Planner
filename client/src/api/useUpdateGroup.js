import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useUpdateGroup() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateGroup'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.patch(groupUrl(id), body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => queryClient.setQueryData(queryKeys.group(group._id), group),
  });
}
