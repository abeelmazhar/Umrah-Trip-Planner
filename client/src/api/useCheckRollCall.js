import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupRollCheckUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { RollCallSchema } from './responseTypes/group.types';

function saveRoll(queryClient, id, roll) {
  queryClient.setQueryData(queryKeys.dashboard(id), (current) => (current ? { ...current, openRollCall: roll } : current));
}

export default function useCheckRollCall() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['checkRollCall'],
    mutationFn: ({ id, rollId, scan, memberId }) =>
      axiosPrivate
        .post(groupRollCheckUrl(id, rollId), scan ? { scan } : { memberId })
        .then((response) => readData(RollCallSchema, response.data)),
    onSuccess: (roll, { id }) => saveRoll(queryClient, id, roll),
  });
}
