import { useQueries } from '@tanstack/react-query';
import { bestTimesUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { BestTimesSchema } from './responseTypes/planning.types';

export default function useGetBestTimes(queries) {
  const axiosPrivate = useAxiosPrivate();
  return useQueries({
    queries: (queries || []).map((params) => ({
      queryKey: queryKeys.bestTimes(params.city, params.date, params.days),
      queryFn: async ({ signal }) => {
        const response = await axiosPrivate.get(bestTimesUrl, { params, signal });
        return readData(BestTimesSchema, response.data);
      },
    })),
  });
}
