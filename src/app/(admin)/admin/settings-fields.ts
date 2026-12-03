/** Website settings shown on /admin/settings (same order/labels as the PHP version). */
export const SETTINGS_FIELDS: { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'weekdays' }[] = [
  { key: 'business_name', label: 'Business Name', type: 'text' },
  { key: 'tagline', label: 'Tagline', type: 'text' },
  { key: 'whatsapp_number', label: 'WhatsApp Phone Number', type: 'text' },
  { key: 'business_location', label: 'Business Location', type: 'text' },
  { key: 'store_lat', label: 'Store Latitude (for delivery distance)', type: 'text' },
  { key: 'store_lng', label: 'Store Longitude (for delivery distance)', type: 'text' },
  { key: 'delivery_areas', label: 'Delivery Areas (separate with commas)', type: 'textarea' },
  { key: 'delivery_fee', label: 'Delivery Fees', type: 'text' },
  { key: 'delivery_time', label: 'Delivery Time', type: 'text' },
  { key: 'opening_hours', label: 'Opening Hours (self-pickup / walk-in)', type: 'text' },
  { key: 'business_description', label: 'Business Description', type: 'textarea' },
  { key: 'order_lead_days', label: 'Book at least (days ahead)', type: 'number' },
  { key: 'max_orders_per_day', label: 'Max orders per day', type: 'number' },
  { key: 'closed_weekdays', label: 'Closed every week on', type: 'weekdays' },
  { key: 'closed_dates', label: 'Closed dates (holidays / days off)', type: 'textarea' },
];
