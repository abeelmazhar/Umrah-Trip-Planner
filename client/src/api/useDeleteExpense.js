import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripExpenseUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useDeleteExpense() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteExpense'],
    mutationFn: ({ id, expenseId }) =>
      axiosPrivate.delete(tripExpenseUrl(id, expenseId)).then((response) => readData(TripSchema, response.data)),
    onSuccess: (trip) => queryClient.setQueryData(queryKeys.trip(trip._id), trip),
  });
}
