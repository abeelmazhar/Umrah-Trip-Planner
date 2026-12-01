import { useMutation, useQueryClient } from '@tanstack/react-query';
import { groupRollUndoUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { RollCallSchema } from './responseTypes/group.types';

export default function useUndoRollCall() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['undoRollCall'],
    mutationFn: ({ id, rollId, memberId }) =>
      axiosPrivate.delete(groupRollUndoUrl(id, rollId, memberId)).then((response) => readData(RollCallSchema, response.data)),
    onSuccess: (roll, { id }) => {
      queryClient.setQueryData(queryKeys.dashboard(id), (current) => (current ? { ...current, openRollCall: roll } : current));
    },
  });
}
