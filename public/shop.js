/* Shop details and catalogue for EN Mathura Gold Jewellery.
   Today's 22K rate lives in rates.json, so prices follow it without editing this file.
   Fields marked TODO are waiting for details from the shop. */
window.SHOP = {
  name: 'EN Mathura Gold Jewellery',
  timeZone: 'Asia/Kolkata',
  ratesUrl: '/api/rate',       // live rate: shop override, else market feed
  fallbackRatesUrl: '/rates.json',  // used only if the rate service is down

  // TODO: confirm with the shop
  contact: {
    address: null,        // e.g. '12, Main Road, Town, District 600000'
    mapsUrl: null,        // Google Maps share link
    phone: null,          // e.g. '+91 98765 43210'
    whatsapp: null        // digits only with country code, e.g. '919876543210'
  },

  gst: 0.03,              // GST on gold jewellery: 3% of gold value plus making charges
  buyback: {
    exchange: 1.0,        // TODO: confirm. Old gold exchanged for new jewellery, share of value paid
    cash: 0.97            // TODO: confirm. Old gold sold for cash, share of value paid
  },

  // TODO: confirm. 0 = Sunday ... 6 = Saturday. Minutes after midnight, or null when closed.
  hours: {
    0: [10 * 60, 14 * 60],
    1: [10 * 60, 20 * 60 + 30],
    2: [10 * 60, 20 * 60 + 30],
    3: [10 * 60, 20 * 60 + 30],
    4: [10 * 60, 20 * 60 + 30],
    5: [10 * 60, 20 * 60 + 30],
    6: [10 * 60, 20 * 60 + 30]
  },

  // Product photos: put a square photo in public/assets/products/<id>.webp and add photo: true to that item.
  // While photos are AI-generated rather than the shop's own pieces, this label shows under each one.
  photoLabel: 'Design illustration',

  categories: [
    { id: 'necklaces', name: 'Necklaces' },
    { id: 'bangles', name: 'Bangles' },
    { id: 'earrings', name: 'Earrings' },
    { id: 'rings', name: 'Rings' },
    { id: 'chains', name: 'Chains' },
    { id: 'coins', name: 'Coins' }
  ],

  // TODO: replace with the shop's real pieces and photos.
  // All pieces are 22K (916). weight in grams, making as a share of gold value, stones in rupees.
  items: [
    { id: 'lakshmi-haram', cat: 'necklaces', name: 'Lakshmi temple haram', weight: 48.6, making: 0.16, stones: 0, icon: 'haram', tags: ['bridal'] },
    { id: 'mango-mala', cat: 'necklaces', name: 'Mango mala necklace', weight: 32.4, making: 0.14, stones: 0, icon: 'mangomala', tags: ['bridal'] },
    { id: 'kemp-choker', cat: 'necklaces', name: 'Kemp stone choker', weight: 24.8, making: 0.15, stones: 6500, icon: 'choker', tags: [] },
    { id: 'leaf-pendant', cat: 'necklaces', name: 'Leaf pendant with chain', weight: 6.2, making: 0.12, stones: 0, icon: 'pendant', tags: ['light'] },

    { id: 'plain-bangles', cat: 'bangles', name: 'Plain bangles, pair', weight: 20.1, making: 0.08, stones: 0, icon: 'bangle', tags: [] },
    { id: 'peacock-kada', cat: 'bangles', name: 'Peacock kada', weight: 28.3, making: 0.13, stones: 0, icon: 'kada', tags: ['bridal'] },
    { id: 'kids-bangles', cat: 'bangles', name: "Children's bangles, pair", weight: 8.0, making: 0.1, stones: 0, icon: 'kidbangle', tags: ['light'] },

    { id: 'jhumka', cat: 'earrings', name: 'Classic jhumkas', weight: 9.6, making: 0.14, stones: 0, icon: 'jhumka', tags: [] },
    { id: 'studs', cat: 'earrings', name: 'Everyday studs', weight: 2.4, making: 0.12, stones: 0, icon: 'stud', tags: ['light'] },

    { id: 'navaratna-ring', cat: 'rings', name: 'Navaratna ring', weight: 5.2, making: 0.12, stones: 3200, icon: 'navaratna', tags: [] },
    { id: 'band-ring', cat: 'rings', name: 'Plain band ring', weight: 3.8, making: 0.08, stones: 0, icon: 'ring', tags: ['light'] },

    { id: 'rope-chain', cat: 'chains', name: 'Rope chain, 20 inch', weight: 16.0, making: 0.07, stones: 0, icon: 'rope', tags: [] },
    { id: 'thali-chain', cat: 'chains', name: 'Thali chain, 24 inch', weight: 24.0, making: 0.07, stones: 0, icon: 'thali', tags: ['bridal'] },

    { id: 'coin-8g', cat: 'coins', name: 'Lakshmi coin, 1 sovereign (8 g)', weight: 8.0, making: 0.03, stones: 0, icon: 'coinlakshmi', tags: [] },
    { id: 'coin-1g', cat: 'coins', name: 'Gold coin, 1 g', weight: 1.0, making: 0.05, stones: 0, icon: 'coin', tags: ['light'] }
  ]
};
