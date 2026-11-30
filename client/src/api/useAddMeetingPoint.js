import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupMeetingPointsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

export default function useAddMeetingPoint() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['addMeetingPoint'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.post(groupMeetingPointsUrl(id), body).then((response) => readData(GroupSchema, response.data)),
    onSuccess: (group) => queryClient.setQueryData(queryKeys.group(group._id), group),
  });
}
