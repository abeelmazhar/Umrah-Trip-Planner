import { useQuery } from '@tanstack/react-query';
import { queryKeys, tripsUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { TripListSchema } from './responseTypes/trip.types';

export default function useGetTrips(enabled = true) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.trips,
    enabled,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(tripsUrl, { signal });
      return readData(TripListSchema, response.data);
    },
  });
}
