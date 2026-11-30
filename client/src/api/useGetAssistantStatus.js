import { useQuery } from '@tanstack/react-query';
import { assistantStatusUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { AssistantStatusSchema } from './responseTypes/assistant.types';

export default function useGetAssistantStatus(enabled = true) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.assistantStatus,
    enabled,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(assistantStatusUrl, { signal });
      return readData(AssistantStatusSchema, response.data);
    },
  });
}
