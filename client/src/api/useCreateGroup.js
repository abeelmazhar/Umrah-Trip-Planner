import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useCreateGroup() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['createGroup'],
    mutationFn: (body) =>
      axiosPrivate.post(groupsUrl, body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => {
      queryClient.setQueryData(queryKeys.group(group._id), group);
      queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    },
  });
}
