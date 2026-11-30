import { useQuery } from '@tanstack/react-query';
import { metaUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { MetaSchema } from './responseTypes/planning.types';

export default function useGetMeta() {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.meta,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(metaUrl, { signal });
      return readData(MetaSchema, response.data);
    },
  });
}
