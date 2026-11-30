import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useDeleteTrip() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteTrip'],
    mutationFn: (id) => axiosPrivate.delete(tripUrl(id)),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.trip(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.trips });
    },
  });
}
