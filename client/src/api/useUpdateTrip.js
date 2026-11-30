import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useUpdateTrip() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateTrip'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.patch(tripUrl(id), body).then((response) => readData(TripSchema, response.data)),
    onSuccess: (trip) => {
      queryClient.setQueryData(queryKeys.trip(trip._id), trip);
      queryClient.invalidateQueries({ queryKey: queryKeys.trips });
    },
  });
}
