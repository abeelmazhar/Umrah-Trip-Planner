import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationPreferencesUrl, queryKeys } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { NotificationPreferencesSchema } from './responseTypes/notification.types';

export default function useUpdateNotificationPreferences() {
  const axiosPrivate = useAxiosPrivate();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateNotificationPreferences'],
    mutationFn: (body) =>
      axiosPrivate
        .put(notificationPreferencesUrl, body)
        .then((response) => readData(NotificationPreferencesSchema, response.data)),
    onSuccess: (data) => queryClient.setQueryData(queryKeys.preferences, data),
  });
}
