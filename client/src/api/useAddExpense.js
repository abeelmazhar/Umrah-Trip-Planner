import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripExpensesUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useAddExpense() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['addExpense'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.post(tripExpensesUrl(id), body).then((response) => readData(TripSchema, response.data)),
    onSuccess: (trip) => queryClient.setQueryData(queryKeys.trip(trip._id), trip),
  });
}
