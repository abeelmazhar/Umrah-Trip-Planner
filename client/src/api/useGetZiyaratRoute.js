import { useQuery } from '@tanstack/react-query';
import { queryKeys, ziyaratRouteUrl } from './apiConstants';
import useAxiosPrivate from './useAxiosPrivate';
import { readData } from '../utils/helpers';
import { ZiyaratRouteSchema } from './responseTypes/planning.types';

export default function useGetZiyaratRoute({ city, places, fromLat, fromLng, enabled }) {
  const axiosPrivate = useAxiosPrivate();
  const placeKey = (places || []).join(',');
  return useQuery({
    queryKey: queryKeys.ziyaratRoute(city, placeKey, fromLat, fromLng),
    enabled: Boolean(enabled && city && placeKey),
    queryFn: async ({ signal }) => {
      const params = { city, places: placeKey };
      if (fromLat != null && fromLng != null) {
        params.fromLat = fromLat;
        params.fromLng = fromLng;
      }
      const response = await axiosPrivate.get(ziyaratRouteUrl, { params, signal });
      return readData(ZiyaratRouteSchema, response.data);
    },
  });
}
