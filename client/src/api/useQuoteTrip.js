import { useQuery } from '@tanstack/react-query';
import { queryKeys, quoteTripUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { QuoteSchema } from './responseTypes/trip.types';

export default function useQuoteTrip(payload) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.quote(payload),
    enabled: Boolean(payload),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.post(quoteTripUrl, payload, { signal });
      return readData(QuoteSchema, response.data);
    },
  });
}
