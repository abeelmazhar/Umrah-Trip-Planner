import { useMutation, useQueryClient } from '@tanstack/react-query';
import { joinGroupUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useJoinGroup() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['joinGroup'],
    mutationFn: (body) =>
      axiosPrivate.post(joinGroupUrl, body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => {
      queryClient.setQueryData(queryKeys.group(group._id), group);
      queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    },
  });
}
