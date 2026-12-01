import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupRollCloseUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { RollCallSchema } from './responseTypes/group.types';

export default function useCloseRollCall() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['closeRollCall'],
    mutationFn: ({ id, rollId }) =>
      axiosPrivate.post(groupRollCloseUrl(id, rollId)).then((response) => readData(RollCallSchema, response.data)),
    onSuccess: (roll, { id }) => {
      queryClient.setQueryData(queryKeys.dashboard(id), (current) => (
        current ? { ...current, openRollCall: null, lastRollCall: roll } : current
      ));
    },
  });
}
