import { useQuery } from '@tanstack/react-query';
import { groupDashboardUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { DashboardSchema } from './responseTypes/group.types';

export default function useGetDashboard(id, enabled = true) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.dashboard(id),
    enabled: Boolean(enabled && id),
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(groupDashboardUrl(id), { signal });
      return readData(DashboardSchema, response.data);
    },
  });
}
