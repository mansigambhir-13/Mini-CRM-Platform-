export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

export const ENDPOINTS = {
  // Auth
  LOGIN: '/api/auth/login',
  REGISTER: '/api/auth/register',
  GOOGLE_AUTH: '/api/auth/google',
  ME: '/api/auth/me',
  LOGOUT: '/api/auth/logout',
  
  // Customers
  CUSTOMERS: '/api/customers',
  CUSTOMERS_BULK: '/api/customers/bulk',
  
  // Orders
  ORDERS: '/api/orders',
  ORDERS_BULK: '/api/orders/bulk',
  
  // Segments
  SEGMENTS: '/api/segments',
  SEGMENTS_PREVIEW: '/api/segments/preview',
  
  // Campaigns
  CAMPAIGNS: '/api/campaigns',
  CAMPAIGN_STATS: '/api/campaigns/stats/summary',
  
  // AI
  AI_SEGMENT_FROM_TEXT: '/api/ai/segment-from-text',
  AI_SUGGEST_MESSAGE: '/api/ai/suggest-message',
  AI_CAMPAIGN_INSIGHTS: '/api/ai/campaign-insights',
  AI_AUTO_TAG: '/api/ai/auto-tag',
  AI_SUGGEST_SCHEDULE: '/api/ai/suggest-schedule',
  
  // Delivery
  DELIVERY_STATUS: '/api/delivery/status',
  DELIVERY_RETRY: '/api/delivery/retry',
}