import { useQuery } from '@tanstack/react-query';
import { lostCardUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { LostCardSchema } from './responseTypes/share.types';

export default function useGetLostCard(token) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.lost(token),
    enabled: Boolean(token),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(lostCardUrl(token), { signal });
      return readData(LostCardSchema, response.data);
    },
  });
}
