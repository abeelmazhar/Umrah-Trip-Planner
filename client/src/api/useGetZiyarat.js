import { useQuery } from '@tanstack/react-query';
import { queryKeys, ziyaratUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { ZiyaratSchema } from './responseTypes/planning.types';

export default function useGetZiyarat(city, date, enabled) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.ziyarat(city, date),
    enabled: Boolean(enabled && city && date),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(ziyaratUrl, { params: { city, date }, signal });
      return readData(ZiyaratSchema, response.data);
    },
  });
}
