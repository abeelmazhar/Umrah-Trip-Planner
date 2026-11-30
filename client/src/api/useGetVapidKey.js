import { useQuery } from '@tanstack/react-query';
import { vapidKeyUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { VapidKeySchema } from './responseTypes/notification.types';

export default function useGetVapidKey(enabled = false) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: ['vapid-public-key'],
    enabled,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(vapidKeyUrl, { signal });
      return readData(VapidKeySchema, response.data);
    },
  });
}
