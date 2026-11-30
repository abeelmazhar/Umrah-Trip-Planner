import { useQuery } from '@tanstack/react-query';
import { meUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { MeSchema } from './responseTypes/auth.types';

export default function useGetMe(enabled) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.me,
    enabled,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(meUrl, { signal });
      return readData(MeSchema, response.data);
    },
  });
}
