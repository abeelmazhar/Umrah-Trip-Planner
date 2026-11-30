import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripShareUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useDisableShare() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['disableShare'],
    mutationFn: (id) => axiosPrivate.delete(tripShareUrl(id)),
    onSuccess: (_data, id) => {
      queryClient.setQueryData(queryKeys.trip(id), (trip) => (trip ? { ...trip, shareToken: undefined } : trip));
    },
  });
}
