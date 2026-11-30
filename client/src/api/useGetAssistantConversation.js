import { useQuery } from '@tanstack/react-query';
import { assistantConversationUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { AssistantConversationSchema } from './responseTypes/assistant.types';

export default function useGetAssistantConversation(tripId, enabled = true) {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.assistantConversation(tripId),
    enabled: enabled && tripId !== undefined,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(assistantConversationUrl, {
        params: tripId ? { tripId } : {},
        signal,
      });
      return readData(AssistantConversationSchema, response.data);
    },
  });
}
