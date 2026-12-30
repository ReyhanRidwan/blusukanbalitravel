import { EXPERIENCES, VEHICLES, BOOKING_ADDONS } from '../src/data.ts';
import { SITE_CONFIG } from './siteConfig.ts';
import type {
  AppSettings,
  CatalogAddon,
  CatalogArticle,
  CatalogTour,
  CatalogVehicle,
} from './types.ts';

const EXTRA_SEED_GALLERY: Record<string, string[]> = {
  'nusa-penida': [
    '/nusa_penida_golden_beach_1783579187768.jpg',
    '/bali_ocean_bg_1783528769356.jpg',
    '/ocean_luxury_escape_1783528733687.jpg',
  ],
  'nusa-dua': [
    '/nusa_dua_beach_1783579200979.jpg',
    '/bali_ocean_bg_1783528769356.jpg',
  ],
  'uluwatu': [
    '/uluwatu_cliff_1783579271777.jpg',
    '/bali_ocean_bg_1783528769356.jpg',
  ],
  'atv-quad': [
    '/activity_atv_jungle_1783677762979.jpg',
    '/atv_jungle_mud_ride_1783582056528.jpg',
  ],
  'river-tubing': [
    '/activity_river_tubing_1783677780719.jpg',
    '/river_tubing_adventure_1783582073762.jpg',
  ],
};

export function getSeedTours(): CatalogTour[] {
  return EXPERIENCES.map((exp, idx) => {
    const imgs: string[] = [];
    if (exp.cardImage) imgs.push(exp.cardImage);
    if (exp.bgImage && !imgs.includes(exp.bgImage)) imgs.push(exp.bgImage);
    for (const extra of EXTRA_SEED_GALLERY[exp.id] ?? []) {
      if (!imgs.includes(extra)) imgs.push(extra);
    }
    return {
      ...exp,
      images: imgs,
      discountPercent: null,
      itinerary: exp.itinerary.map((item) => ({ ...item })),
      inclusions: [...exp.inclusions],
      exclusions: [...exp.exclusions],
      highlights: [...exp.highlights],
      active: true,
      sortOrder: idx,
    };
  });
}

export function getSeedVehicles(): CatalogVehicle[] {
  return VEHICLES.map((v, idx) => ({
    ...v,
    features: [...v.features],
    active: true,
    sortOrder: idx,
  }));
}

export function getSeedAddons(): CatalogAddon[] {
  return BOOKING_ADDONS.map((a, idx) => ({
    ...a,
    active: true,
    sortOrder: idx,
  }));
}

export function getSeedArticles(): CatalogArticle[] {
  return [
    {
      id: 'panduan-atv-jungle-ubud',
      title: 'Panduan Lengkap ATV Jungle & Mud Ride di Ubud untuk Pemula',
      slug: 'panduan-atv-jungle-ubud',
      category: 'Tips Petualangan',
      excerpt:
        'Persiapan pakaian, rute terbaik melewati terowongan batu & air terjun, serta tips keselamatan sebelum memacu adrenalin di jalur ATV Ubud.',
      content:
        'Menjelajahi jalur hutan Ubud dengan ATV Quad Bike adalah salah satu aktivitas favorit wisatawan di Bali. Rute yang kami pilih mencakup persawahan hijau, jalur berlumpur alami, sungai dangkal, hingga terowongan batu ikonik.\n\nBagi pemula, Anda tidak perlu khawatir karena instruktur berlisensi akan memberikan sesi briefing dan uji coba track sebelum masuk ke jalur utama. Kami menyarankan memakai pakaian santai yang tidak masalah jika terkena lumpur, serta membawa satu set pakaian ganti untuk mandi setelah sesi selesai.\n\nFasilitas ruang bilas air hangat, handuk bersih, loker pribadi, serta makan siang prasmanan sudah termasuk dalam setiap paket privat Blusukan Bali Travel.',
      coverImage: '/activity_atv_jungle_1783677762979.jpg',
      author: 'Tim Editorial Blusukan Bali',
      published: true,
      publishedAt: '2026-12-01',
    },
    {
      id: 'waktu-terbaik-nusa-penida',
      title: 'Waktu Terbaik Mengunjungi Nusa Penida & Pantai Kelingking',
      slug: 'waktu-terbaik-nusa-penida',
      category: 'Destinasi',
      excerpt:
        'Simak musim paling cerah, jam keberangkatan ideal dari Pelabuhan Sanur, dan rekomendasi rute bebas antre ke tebing ikonik Nusa Penida.',
      content:
        'Nusa Penida menawarkan lanskap tebing kapur yang dramatis dengan gradasi air laut biru jernih. Musim kemarau antara bulan April hingga Oktober adalah waktu terbaik karena ombak lebih tenang dan langit cerah untuk berfoto di Kelingking Beach maupun Broken Beach.\n\nBerangkat lebih pagi dari Pelabuhan Sanur (sekitar pukul 07.30 WITA) membantu Anda tiba di pulau lebih awal sehingga suasana lebih lengang dan pencahayaan foto sangat maksimal.\n\nDengan transportasi privat darat dan speedboat eksklusif, perjalanan Anda menjadi lebih santai dan fleksibel tanpa terburu-buru mengikuti jadwal rombongan besar.',
      coverImage: '/nusa_penida_golden_beach_1783579187768.jpg',
      author: 'Tim Editorial Blusukan Bali',
      published: true,
      publishedAt: '2026-12-10',
    },
  ];
}

export function getSeedSettings(): AppSettings {
  return {
    brandName: SITE_CONFIG.brandName,
    adminWhatsapp: SITE_CONFIG.defaultAdminWhatsapp,
    usdToIdrRate: SITE_CONFIG.defaultUsdToIdrRate,
    globalDiscountPercent: 0,
  };
}
