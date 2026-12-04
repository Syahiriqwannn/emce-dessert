/** Website settings shown on /admin/settings (same order/labels as the PHP version). */
export const SETTINGS_FIELDS: { key: string; label: string; type: 'text' | 'textarea' | 'number' | 'weekdays' }[] = [
  { key: 'business_name', label: 'Business Name', type: 'text' },
  { key: 'tagline', label: 'Tagline', type: 'text' },
  { key: 'whatsapp_number', label: 'WhatsApp Phone Number', type: 'text' },
  { key: 'business_location', label: 'Business Location', type: 'text' },
  { key: 'store_lat', label: 'Store latitude', type: 'text' },
  { key: 'store_lng', label: 'Store longitude', type: 'text' },
  { key: 'delivery_areas', label: 'Delivery Areas (separate with commas)', type: 'textarea' },
  { key: 'delivery_time', label: 'Delivery Time', type: 'text' },
  { key: 'opening_hours', label: 'Opening Hours (self-pickup / walk-in)', type: 'text' },
  { key: 'business_description', label: 'Business Description', type: 'textarea' },
  { key: 'order_lead_days', label: 'Book at least (days ahead)', type: 'number' },
  { key: 'max_orders_per_day', label: 'Max orders per day', type: 'number' },
  { key: 'closed_weekdays', label: 'Closed every week on', type: 'weekdays' },
  { key: 'closed_dates', label: 'Closed dates (holidays / days off)', type: 'textarea' },
];

/** Editable settings groups. "dates" lives on its own page (/admin/order-dates). */
export const SETTINGS_SECTIONS = [
  {
    id: 'brand',
    kicker: 'Storefront',
    title: 'Store & Brand Identity',
    description: 'Set the name and message customers see across your storefront.',
    fields: ['business_name', 'tagline', 'business_description'],
  },
  {
    id: 'contact',
    kicker: 'Contact',
    title: 'Contact & Location',
    description: 'Keep your customer contact details current and easy to find.',
    fields: ['whatsapp_number', 'business_location', 'store_location'], // store_location = store_lat + store_lng on a map
  },
  {
    id: 'operations',
    kicker: 'Operations',
    title: 'Orders & Delivery',
    description: 'Explain delivery coverage and when customers can collect orders. The delivery fee is automatic (from the shop pin).',
    fields: ['delivery_areas', 'delivery_time', 'opening_hours'],
  },
  {
    id: 'dates',
    kicker: 'Order dates',
    title: 'When Customers Can Order',
    description: 'Control which dates customers can pick in the cart. Checked again when the order is saved.',
    fields: ['order_lead_days', 'max_orders_per_day', 'closed_weekdays', 'closed_dates'],
  },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id'];
