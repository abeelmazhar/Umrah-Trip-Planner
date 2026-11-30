import { useMutation } from '@tanstack/react-query';
import { tripRitualUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { RitualSchema } from './responseTypes/trip.types';

export default function useUpdateRitual() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['updateRitual'],
    mutationFn: ({ id, body }) =>
      axiosPrivate.patch(tripRitualUrl(id), body).then((response) => readData(RitualSchema, response.data)),
  });
}
