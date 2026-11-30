import { useQuery } from '@tanstack/react-query';
import { notificationPreferencesUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { NotificationPreferencesSchema } from './responseTypes/notification.types';

export default function useGetNotificationPreferences() {
  const axiosPrivate = useAxiosPrivate();
  return useQuery({
    queryKey: queryKeys.preferences,
    queryFn: async ({ signal }) => {
      const response = await axiosPrivate.get(notificationPreferencesUrl, { signal });
      return readData(NotificationPreferencesSchema, response.data);
    },
  });
}
