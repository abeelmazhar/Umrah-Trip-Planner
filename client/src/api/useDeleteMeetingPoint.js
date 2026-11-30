import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupMeetingPointUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useDeleteMeetingPoint() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteMeetingPoint'],
    mutationFn: ({ id, pointId }) =>
      axiosPrivate.delete(groupMeetingPointUrl(id, pointId)).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => queryClient.setQueryData(queryKeys.group(group._id), group),
  });
}
