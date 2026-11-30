import { useMutation } from '@tanstack/react-query';
import { tripChecklistUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { ChecklistItemSchema } from './responseTypes/trip.types';

export default function useUpdateChecklistItem() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['updateChecklistItem'],
    mutationFn: ({ id, itemId, done }) =>
      axiosPrivate
        .patch(tripChecklistUrl(id, itemId), { done })
        .then((response) => readData(ChecklistItemSchema, response.data)),
  });
}
