import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripsUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useCreateTrip() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['createTrip'],
    mutationFn: (body) =>
      axiosPrivate.post(tripsUrl, body).then((response) => readData(TripSchema, response.data)),
    onSuccess: (trip) => {
      queryClient.setQueryData(queryKeys.trip(trip._id), trip);
      queryClient.invalidateQueries({ queryKey: queryKeys.trips });
    },
  });
}
