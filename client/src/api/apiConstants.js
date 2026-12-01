import axios from 'axios';

// VITE_API_URL is the deployed client setting (no trailing slash).
// VITE_BASE_SERVICE_URL overrides it when present. A trailing slash is stripped
// before "api/" is added, so either form works.
const serviceRoot = import.meta.env.VITE_BASE_SERVICE_URL || import.meta.env.VITE_API_URL || '';
export const apiBaseUrl = `${String(serviceRoot).replace(/\/$/, '')}/api/`;

export const TOKEN_KEY = 'umrah_token';

const pathId = (id) => encodeURIComponent(id);

export const loginUrl = `${apiBaseUrl}auth/login`;
export const registerUrl = `${apiBaseUrl}auth/register`;
export const meUrl = `${apiBaseUrl}auth/me`;

export const hotelsUrl = `${apiBaseUrl}hotels`;
export const metaUrl = `${apiBaseUrl}meta`;
export const bestTimesUrl = `${apiBaseUrl}best-times`;
export const ziyaratUrl = `${apiBaseUrl}ziyarat`;
export const ziyaratRouteUrl = `${apiBaseUrl}ziyarat/route`;

export const tripsUrl = `${apiBaseUrl}trips`;
export const quoteTripUrl = `${apiBaseUrl}trips/quote`;
export const tripUrl = (id) => `${apiBaseUrl}trips/${pathId(id)}`;
export const tripChecklistUrl = (id, itemId) => `${tripUrl(id)}/checklist/${pathId(itemId)}`;
export const tripExpensesUrl = (id) => `${tripUrl(id)}/expenses`;
export const tripExpenseUrl = (id, expenseId) => `${tripExpensesUrl(id)}/${pathId(expenseId)}`;
export const tripRitualUrl = (id) => `${tripUrl(id)}/ritual`;
export const tripZiyaratUrl = (id) => `${tripUrl(id)}/ziyarat`;
export const tripShareUrl = (id) => `${tripUrl(id)}/share`;

export const groupsUrl = `${apiBaseUrl}groups`;
export const joinGroupUrl = `${apiBaseUrl}groups/join`;
export const groupUrl = (id) => `${apiBaseUrl}groups/${pathId(id)}`;
export const groupCodeUrl = (id) => `${groupUrl(id)}/code`;
export const groupMeUrl = (id) => `${groupUrl(id)}/me`;
export const groupMemberUrl = (id, memberId) => `${groupUrl(id)}/members/${pathId(memberId)}`;
export const groupMeetingPointsUrl = (id) => `${groupUrl(id)}/meeting-points`;
export const groupMeetingPointUrl = (id, pointId) => `${groupMeetingPointsUrl(id)}/${pathId(pointId)}`;
export const groupLocationUrl = (id) => `${groupUrl(id)}/location`;
export const groupImportUrl = (id) => `${groupUrl(id)}/members/import`;
export const groupExportUrl = (id) => `${groupUrl(id)}/members/export.csv`;
export const groupMemberEditUrl = (id, memberId) => `${groupUrl(id)}/members/${pathId(memberId)}`;
export const groupRollCallsUrl = (id) => `${groupUrl(id)}/roll-calls`;
export const groupRollCallUrl = (id, rollId) => `${groupRollCallsUrl(id)}/${pathId(rollId)}`;
export const groupRollCheckUrl = (id, rollId) => `${groupRollCallUrl(id, rollId)}/check`;
export const groupRollUndoUrl = (id, rollId, memberId) => `${groupRollCheckUrl(id, rollId)}/${pathId(memberId)}`;
export const groupRollCloseUrl = (id, rollId) => `${groupRollCallUrl(id, rollId)}/close`;
export const groupAnnouncementsUrl = (id) => `${groupUrl(id)}/announcements`;
export const groupDashboardUrl = (id) => `${groupUrl(id)}/dashboard`;

export const shareUrl = (token) => `${apiBaseUrl}share/${pathId(token)}`;
export const lostCardUrl = (token) => `${apiBaseUrl}lost/${pathId(token)}`;

export const vapidKeyUrl = `${apiBaseUrl}notifications/vapid-public-key`;
export const subscribeUrl = `${apiBaseUrl}notifications/subscribe`;
export const unsubscribeUrl = `${apiBaseUrl}notifications/unsubscribe`;
export const notificationPreferencesUrl = `${apiBaseUrl}notifications/preferences`;
export const notificationTestUrl = `${apiBaseUrl}notifications/test`;

export const assistantStatusUrl = `${apiBaseUrl}assistant/status`;
export const assistantConversationUrl = `${apiBaseUrl}assistant/conversation`;
export const assistantFeedbackUrl = `${apiBaseUrl}assistant/feedback`;
export const assistantChatUrl = `${apiBaseUrl}assistant/chat`;

export const queryKeys = {
  me: ['me'],
  trips: ['trips'],
  trip: (id) => ['trip', id],
  quote: (payload) => ['trip-quote', payload],
  groups: ['groups'],
  group: (id) => ['group', id],
  dashboard: (id) => ['group-dashboard', id],
  hotels: ['hotels'],
  meta: ['meta'],
  ziyarat: (city, date) => ['ziyarat', city, date],
  ziyaratRoute: (city, places, fromLat, fromLng) => ['ziyarat-route', city, places, fromLat ?? '', fromLng ?? ''],
  bestTimes: (city, date, days) => ['best-times', city, date, days],
  preferences: ['notification-preferences'],
  share: (token) => ['share', token],
  lost: (token) => ['lost', token],
  assistantStatus: ['assistant', 'status'],
  assistantConversation: (tripId) => ['assistant', 'conversation', tripId || ''],
};

// One client for signed-in calls. Cookies are not used: the server CORS
// config does not allow credentials, and the session is a Bearer token.
export const axiosPrivate = axios.create({
  headers: { 'Content-Type': 'application/json' },
});
