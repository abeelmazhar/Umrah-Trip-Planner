import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripZiyaratUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useSaveZiyarat() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['saveZiyarat'],
    mutationFn: ({ id, plans }) =>
      axiosPrivate.put(tripZiyaratUrl(id), { plans }).then((response) => readData(TripSchema, response.data)),
    onSuccess: (trip) => queryClient.setQueryData(queryKeys.trip(trip._id), trip),
  });
}
