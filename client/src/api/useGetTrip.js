import { useQuery } from '@tanstack/react-query';
import { queryKeys, tripUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripSchema } from './responseTypes/trip.types';

export default function useGetTrip(id) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.trip(id),
    enabled: Boolean(id),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(tripUrl(id), { signal });
      return readData(TripSchema, response.data);
    },
  });
}
