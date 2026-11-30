import { useQuery } from '@tanstack/react-query';
import { hotelsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { HotelListSchema } from './responseTypes/planning.types';

export default function useGetHotels() {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.hotels,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(hotelsUrl, { signal });
      return readData(HotelListSchema, response.data);
    },
  });
}
