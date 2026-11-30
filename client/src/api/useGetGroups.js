import { useQuery } from '@tanstack/react-query';
import { groupsUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { GroupListSchema } from './responseTypes/group.types';

export default function useGetGroups() {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.groups,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(groupsUrl, { signal });
      return readData(GroupListSchema, response.data);
    },
  });
}
