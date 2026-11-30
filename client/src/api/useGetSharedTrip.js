import { useQuery } from '@tanstack/react-query';
import { queryKeys, shareUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { SharedTripSchema } from './responseTypes/share.types';

export default function useGetSharedTrip(token) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.share(token),
    enabled: Boolean(token),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(shareUrl(token), { signal });
      return readData(SharedTripSchema, response.data);
    },
  });
}
