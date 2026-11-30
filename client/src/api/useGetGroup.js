import { useQuery } from '@tanstack/react-query';
import { groupUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupSchema } from './responseTypes/group.types';

const REFRESH_MS = 20000;

export default function useGetGroup(id) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.group(id),
    enabled: Boolean(id),
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(groupUrl(id), { signal });
      return readData(GroupSchema, response.data);
    },
  });
}
