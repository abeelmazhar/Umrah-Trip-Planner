import { useMutation } from '@tanstack/react-query';
import { groupExportUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';

export default function useExportMembers() {
  const axiosPrivate = useAxiosPrivate();
  return useMutation({
    mutationKey: ['exportMembers'],
    mutationFn: async (id) => {
      const response = await axiosPrivate.get(groupExportUrl(id), { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'group-members.csv';
      link.click();
      URL.revokeObjectURL(url);
    },
  });
}
