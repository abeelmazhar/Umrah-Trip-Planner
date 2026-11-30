import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys, tripShareUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { ShareTokenSchema } from './responseTypes/trip.types';

export default function useEnableShare() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['enableShare'],
    mutationFn: (id) =>
      axiosPrivate.post(tripShareUrl(id)).then((response) => readData(ShareTokenSchema, response.data)),
    onSuccess: (data, id) => {
      queryClient.setQueryData(queryKeys.trip(id), (trip) => (trip ? { ...trip, shareToken: data.shareToken } : trip));
    },
  });
}
