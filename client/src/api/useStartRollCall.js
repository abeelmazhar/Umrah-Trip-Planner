import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupRollCallsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { RollCallSchema } from './responseTypes/group.types';

export default function useStartRollCall() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['startRollCall'],
    mutationFn: ({ id, title }) =>
      axiosPrivate.post(groupRollCallsUrl(id), { title }).then((response) => readData(RollCallSchema, response.data)),
    onSuccess: (roll, { id }) => {
      queryClient.setQueryData(queryKeys.dashboard(id), (current) => (
        current ? { ...current, openRollCall: roll, lastRollCall: roll } : current
      ));
    },
  });
}
