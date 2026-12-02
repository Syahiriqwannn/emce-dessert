/**
 * Website text in Bahasa Melayu (default) and English.
 * Product names/descriptions and Settings come from the database and are shown as typed.
 */
export type Lang = 'ms' | 'en';
export const LANGS: Lang[] = ['ms', 'en'];
export const DEFAULT_LANG: Lang = 'ms';
export const LANG_COOKIE = 'lang';

export function toLang(v: string | undefined | null): Lang {
  return v === 'en' || v === 'ms' ? v : DEFAULT_LANG;
}

const en = {
  meta: { home: 'Home', products: 'Products', about: 'About Us', contact: 'Contact', cart: 'My Cart', notFound: 'Product not found' },
  nav: {
    home: 'Home', products: 'Products', categories: 'Categories', about: 'About Us', contact: 'Contact',
    cart: 'Cart', cartTitle: 'Your cart', admin: 'Admin', adminTitle: 'Admin login (staff only)',
    whatsapp: 'WhatsApp', toggleMenu: 'Toggle menu', language: 'Language',
  },
  footer: {
    explore: 'Explore', order: 'Order', pickup: 'Self-pickup / walk-in:', orderWa: 'Order via WhatsApp',
    rights: 'All rights reserved.',
  },
  home: {
    heroTitle: 'Sweet Moments, Made Special',
    heroText: 'Discover delicious homemade cakes and desserts from EMCÈ DESSERT.',
    explore: 'Explore Our Menu',
    favEyebrow: 'Customer favourites', featured: 'Featured Products', viewAll: 'View All Products',
    browseEyebrow: 'Browse by type', categories: 'Product Categories',
    productCount: (n: number) => `${n} product${n === 1 ? '' : 's'}`,
    aboutEyebrow: 'About us', aboutTitle: (biz: string) => `About ${biz}`, learnMore: 'Learn More',
    readyEyebrow: 'Ready to order?', orderTitle: 'Order Through WhatsApp',
    orderText: 'Add your favourites to the cart, then send your order to us on WhatsApp.',
    chatWa: 'Chat on WhatsApp', location: 'Location', hours: 'Opening hours', delivery: 'Delivery',
  },
  about: {
    title: 'About Us', storyEyebrow: 'Our story',
    extra: 'Every order is made fresh, from rich fudgy brownies and creamy burnt cheesecake to custom decoration cakes for your special days.',
    location: 'Location', pickup: 'Self-Pickup / Walk-in', delivery: 'Delivery', fee: 'Fee', seeMenu: 'See Our Menu',
  },
  contact: {
    title: 'Contact Us', subtitle: 'Order or ask us anything through WhatsApp.',
    ctaTitle: 'Ready to order?', ctaText: 'Send us a message on WhatsApp and we will reply as soon as we can.',
    address: 'Business Address', deliveryInfo: 'Delivery Information', areas: 'Delivery areas',
    fee: 'Fee:', time: 'Time:', pickup: 'Self-Pickup / Walk-in',
  },
  products: {
    title: 'Our Products',
    subtitle: 'Browse our cakes and desserts, add them to your cart, then order through WhatsApp.',
    searchPh: 'Search products by name…', search: 'Search', category: 'Category', allCats: 'All categories',
    sort: 'Sort', sortDefault: 'Sort: Default', sortAsc: 'Price: Low to High', sortDesc: 'Price: High to Low',
    reset: 'Reset', found: (n: number) => `${n} product${n === 1 ? '' : 's'} found`,
    noneTitle: 'No products found',
    noneText: "We couldn't find anything matching your search. Try another keyword or category.",
    viewAll: 'View all products',
    landingEyebrow: 'Freshly made to order', landingTitle: 'Cakes & desserts for every sweet moment',
    landingText: 'Pick your favourites, choose sizes and add-ons, then send your order through WhatsApp in a few taps.',
    browseMenu: 'Browse the menu', orderWa: 'Ask on WhatsApp', shopBy: 'Shop by category',
    perks: ['Homemade, baked fresh', 'Pickup or delivery', 'Easy WhatsApp ordering'],
    menuTitle: 'Our Menu',
  },
  card: { viewDetails: 'View Details', chooseOption: 'Choose Option', addToCart: 'Add to Cart', soldOut: 'Sold Out' },
  detail: {
    products: 'Products', variations: 'Available sizes & variations', variationsHint: 'Pick one or more options and set how many of each, then add them to your cart.',
    addons: 'Add-ons (optional)', soldOutNote: 'This product is currently sold out. WhatsApp us to ask when it will be available again.',
    askWa: 'Ask on WhatsApp', quantity: 'Quantity', decrease: 'Decrease', increase: 'Increase', addToCart: 'Add to Cart',
    viewCart: 'View cart →', related: 'You May Also Like', selectFirst: 'Please select a size / variation first.',
    added: (label: string) => `✓ ${label} added`, viewCartLink: 'View cart',
    inCart: 'In your cart', inCartEmpty: 'Nothing from this product yet.',
    cartAll: (n: number) => `${n} item${n === 1 ? '' : 's'} in cart`,
    addSelected: (n: number) => (n > 1 ? `Add ${n} items to Cart` : 'Add to Cart'),
    selectedTotal: 'Selected', multiAdded: (name: string, n: number) => `✓ ${n} items of ${name} added`,
    notFoundTitle: 'Product not found', notFoundText: 'This product does not exist.', back: 'Back to products',
  },
  cart: {
    title: 'My Cart', subtitle: 'Check your items, then send your order through WhatsApp.',
    loading: 'Loading your cart…', loadErrTitle: 'Could not load your cart', loadErrText: 'Please refresh the page and try again.',
    emptyTitle: 'Your cart is empty', emptyText: 'Browse our desserts and add your favourites.', browse: 'Browse products',
    unknown: 'Unknown product', gone: 'This product is no longer available.', optionGone: 'This option is no longer available.',
    chooseAgain: 'Please choose a size / option again.', soldOut: 'Sold Out',
    onRequest: 'Price on request', each: 'each', remove: 'Remove', clear: 'Clear cart',
    clearConfirm: 'Remove all items from your cart?',
    select: 'Select item', selectAll: 'Select all', removeSelected: (n: number) => `Remove selected (${n})`,
    removeSelectedConfirm: (n: number) => `Remove ${n} selected item${n === 1 ? '' : 's'}?`,
    summary: 'Order Summary', items: 'Items', total: 'Total',
    onRequestHint: 'Some items are “price on request” and are not included in the total. We will confirm on WhatsApp.',
    badHint: 'Unavailable items are left out of your order. Remove them to tidy up your cart.',
    details: 'Your details', name: 'Your name', namePh: 'e.g. Aisyah',
    method: 'Pickup or delivery?', pickup: 'Self-pickup', delivery: 'Delivery',
    area: 'Delivery area', chooseArea: 'Choose your area', feeNote: (fee: string) => `Delivery fee ${fee} (not included in total).`,
    date: 'Date', time: 'Time (optional)',
    note: 'Note for the seller (optional)', notePh: 'e.g. cake message, address details',
    orderWa: 'Order via WhatsApp', saving: 'Opening WhatsApp…',
    waHint: 'You will be taken to WhatsApp with your order already written.',
    errName: 'Please enter your name.', errDate: 'Please choose a date.', errArea: 'Please choose your delivery area.',
    msg: {
      greeting: 'Hello EMCE DESSERT, I would like to order:', orderNo: 'Order', total: 'Total', excl: '(excluding price-on-request items)',
      feeExcl: '+ delivery fee', name: 'Name', method: 'Method', date: 'Date', time: 'Time', note: 'Note',
      priceOnRequest: 'price on request', thanks: 'Thank you!',
    },
  },
  error: { title: 'Something went wrong', text: "We couldn't load this page right now. Please try again in a moment.", retry: 'Try again' },
};

export type Dict = typeof en;

const ms: Dict = {
  meta: { home: 'Utama', products: 'Produk', about: 'Tentang Kami', contact: 'Hubungi', cart: 'Troli Saya', notFound: 'Produk tidak dijumpai' },
  nav: {
    home: 'Utama', products: 'Produk', categories: 'Kategori', about: 'Tentang Kami', contact: 'Hubungi',
    cart: 'Troli', cartTitle: 'Troli anda', admin: 'Admin', adminTitle: 'Log masuk admin (staf sahaja)',
    whatsapp: 'WhatsApp', toggleMenu: 'Buka menu', language: 'Bahasa',
  },
  footer: {
    explore: 'Jelajah', order: 'Tempah', pickup: 'Ambil sendiri / walk-in:', orderWa: 'Tempah melalui WhatsApp',
    rights: 'Hak cipta terpelihara.',
  },
  home: {
    heroTitle: 'Saat Manis, Lebih Istimewa',
    heroText: 'Nikmati kek dan pencuci mulut buatan sendiri yang sedap dari EMCÈ DESSERT.',
    explore: 'Lihat Menu Kami',
    favEyebrow: 'Pilihan pelanggan', featured: 'Produk Pilihan', viewAll: 'Lihat Semua Produk',
    browseEyebrow: 'Ikut jenis', categories: 'Kategori Produk',
    productCount: (n: number) => `${n} produk`,
    aboutEyebrow: 'Tentang kami', aboutTitle: (biz: string) => `Tentang ${biz}`, learnMore: 'Ketahui Lebih Lanjut',
    readyEyebrow: 'Sedia untuk tempah?', orderTitle: 'Tempah Melalui WhatsApp',
    orderText: 'Masukkan pilihan anda ke dalam troli, kemudian hantar tempahan kepada kami melalui WhatsApp.',
    chatWa: 'Chat di WhatsApp', location: 'Lokasi', hours: 'Waktu operasi', delivery: 'Penghantaran',
  },
  about: {
    title: 'Tentang Kami', storyEyebrow: 'Kisah kami',
    extra: 'Setiap tempahan dibuat segar, daripada brownies fudgy dan burnt cheesecake yang lembut hinggalah kek hiasan khas untuk hari istimewa anda.',
    location: 'Lokasi', pickup: 'Ambil Sendiri / Walk-in', delivery: 'Penghantaran', fee: 'Caj', seeMenu: 'Lihat Menu Kami',
  },
  contact: {
    title: 'Hubungi Kami', subtitle: 'Tempah atau tanya apa sahaja melalui WhatsApp.',
    ctaTitle: 'Sedia untuk tempah?', ctaText: 'Hantar mesej kepada kami di WhatsApp dan kami akan balas secepat mungkin.',
    address: 'Alamat Perniagaan', deliveryInfo: 'Maklumat Penghantaran', areas: 'Kawasan penghantaran',
    fee: 'Caj:', time: 'Masa:', pickup: 'Ambil Sendiri / Walk-in',
  },
  products: {
    title: 'Produk Kami',
    subtitle: 'Lihat kek dan pencuci mulut kami, masukkan ke dalam troli, kemudian tempah melalui WhatsApp.',
    searchPh: 'Cari produk ikut nama…', search: 'Cari', category: 'Kategori', allCats: 'Semua kategori',
    sort: 'Susun', sortDefault: 'Susunan: Asal', sortAsc: 'Harga: Rendah ke Tinggi', sortDesc: 'Harga: Tinggi ke Rendah',
    reset: 'Set Semula', found: (n: number) => `${n} produk dijumpai`,
    noneTitle: 'Tiada produk dijumpai',
    noneText: 'Kami tidak jumpa produk yang sepadan. Cuba kata kunci atau kategori lain.',
    viewAll: 'Lihat semua produk',
    landingEyebrow: 'Dibuat segar ikut tempahan', landingTitle: 'Kek & pencuci mulut untuk setiap saat manis',
    landingText: 'Pilih kegemaran anda, pilih saiz dan tambahan, kemudian hantar tempahan melalui WhatsApp dengan mudah.',
    browseMenu: 'Lihat menu', orderWa: 'Tanya di WhatsApp', shopBy: 'Pilih ikut kategori',
    perks: ['Buatan sendiri, dibakar segar', 'Ambil sendiri atau penghantaran', 'Tempah mudah melalui WhatsApp'],
    menuTitle: 'Menu Kami',
  },
  card: { viewDetails: 'Lihat Butiran', chooseOption: 'Pilih Pilihan', addToCart: 'Masuk Troli', soldOut: 'Habis Dijual' },
  detail: {
    products: 'Produk', variations: 'Saiz & pilihan yang ada', variationsHint: 'Pilih satu atau lebih pilihan dan tetapkan kuantiti, kemudian masukkan ke dalam troli.',
    addons: 'Tambahan (pilihan)', soldOutNote: 'Produk ini sudah habis dijual. WhatsApp kami untuk tanya bila ada semula.',
    askWa: 'Tanya di WhatsApp', quantity: 'Kuantiti', decrease: 'Kurang', increase: 'Tambah', addToCart: 'Masuk Troli',
    viewCart: 'Lihat troli →', related: 'Anda Mungkin Suka', selectFirst: 'Sila pilih saiz / pilihan dahulu.',
    added: (label: string) => `✓ ${label} dimasukkan`, viewCartLink: 'Lihat troli',
    inCart: 'Dalam troli anda', inCartEmpty: 'Belum ada produk ini dalam troli.',
    cartAll: (n: number) => `${n} item dalam troli`,
    addSelected: (n: number) => (n > 1 ? `Masukkan ${n} item ke Troli` : 'Masuk Troli'),
    selectedTotal: 'Dipilih', multiAdded: (name: string, n: number) => `✓ ${n} item ${name} dimasukkan`,
    notFoundTitle: 'Produk tidak dijumpai', notFoundText: 'Produk ini tidak wujud.', back: 'Kembali ke produk',
  },
  cart: {
    title: 'Troli Saya', subtitle: 'Semak item anda, kemudian hantar tempahan melalui WhatsApp.',
    loading: 'Memuatkan troli anda…', loadErrTitle: 'Troli tidak dapat dimuatkan', loadErrText: 'Sila muat semula halaman dan cuba lagi.',
    emptyTitle: 'Troli anda kosong', emptyText: 'Lihat pencuci mulut kami dan masukkan pilihan anda.', browse: 'Lihat produk',
    unknown: 'Produk tidak diketahui', gone: 'Produk ini sudah tiada.', optionGone: 'Pilihan ini sudah tiada.',
    chooseAgain: 'Sila pilih saiz / pilihan semula.', soldOut: 'Habis Dijual',
    onRequest: 'Harga atas permintaan', each: 'seunit', remove: 'Buang', clear: 'Kosongkan troli',
    clearConfirm: 'Buang semua item dari troli anda?',
    select: 'Pilih item', selectAll: 'Pilih semua', removeSelected: (n: number) => `Buang yang dipilih (${n})`,
    removeSelectedConfirm: (n: number) => `Buang ${n} item yang dipilih?`,
    summary: 'Ringkasan Tempahan', items: 'Item', total: 'Jumlah',
    onRequestHint: 'Sesetengah item adalah “harga atas permintaan” dan tidak termasuk dalam jumlah. Kami akan sahkan di WhatsApp.',
    badHint: 'Item yang tiada tidak dimasukkan dalam tempahan. Buang item tersebut untuk kemaskan troli anda.',
    details: 'Maklumat anda', name: 'Nama anda', namePh: 'cth. Aisyah',
    method: 'Ambil sendiri atau hantar?', pickup: 'Ambil sendiri', delivery: 'Penghantaran',
    area: 'Kawasan penghantaran', chooseArea: 'Pilih kawasan anda', feeNote: (fee: string) => `Caj penghantaran ${fee} (tidak termasuk dalam jumlah).`,
    date: 'Tarikh', time: 'Masa (pilihan)',
    note: 'Nota untuk penjual (pilihan)', notePh: 'cth. tulisan atas kek, butiran alamat',
    orderWa: 'Tempah melalui WhatsApp', saving: 'Membuka WhatsApp…', waHint: 'Anda akan dibawa ke WhatsApp dengan tempahan yang sudah siap ditulis.',
    errName: 'Sila masukkan nama anda.', errDate: 'Sila pilih tarikh.', errArea: 'Sila pilih kawasan penghantaran.',
    msg: {
      greeting: 'Hai EMCE DESSERT, saya ingin membuat tempahan:', orderNo: 'Tempahan', total: 'Jumlah', excl: '(tidak termasuk item harga atas permintaan)',
      feeExcl: '+ caj penghantaran', name: 'Nama', method: 'Cara', date: 'Tarikh', time: 'Masa', note: 'Nota',
      priceOnRequest: 'harga atas permintaan', thanks: 'Terima kasih!',
    },
  },
  error: { title: 'Ada masalah', text: 'Halaman ini tidak dapat dimuatkan sekarang. Sila cuba sebentar lagi.', retry: 'Cuba lagi' },
};

export const DICTS: Record<Lang, Dict> = { en, ms };
