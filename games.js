// ★ YENİ OYUN EKLEMEK İÇİN: bu listeye bir satır ekle. Lobi kapıyı ve koridoru kendisi büyütür.
// hazir:false → kapı "YAKINDA" olarak kapalı durur.
export const GAMES = [
  { id: 'moon',    ad: 'Ay Süpürücüleri',   alt: 'Moon Sweepers',   url: 'games/moon-sweepers/', renk: ['#7fd4ff', '#2a3cff'], hazir: true },
  { id: 'bomba',   ad: 'Üç Maymun Bomba',   alt: 'Bombanana',       url: 'https://mehmetsamilokten-lab.github.io/bomba/', renk: ['#ffd84a', '#ff5a1f'], hazir: true, disari: true },
  { id: 'patates', ad: 'Patates Lütfen',    alt: 'Potato Please',   url: '', renk: ['#ffcf7a', '#b5651d'], hazir: false },
  { id: 'igne',    ad: 'Samanlıkta İğne',   alt: 'Find The Needle', url: '', renk: ['#ffe9a3', '#c9a227'], hazir: false },
  { id: 'cuceler', ad: 'Korsan Cüceler',    alt: 'Grr Grr Gnomes',  url: '', renk: ['#ff6b6b', '#7a1fa2'], hazir: false },
  { id: 'kazi',    ad: 'Kazı Kazan',        alt: 'Scritchy Scratchy', url: '', renk: ['#a8ff60', '#0f9d58'], hazir: false },
  { id: 'balik',   ad: 'Büyük Balık',       alt: 'Balıkçılık',      url: '', renk: ['#5ef2e0', '#0a6ea8'], hazir: false },
  { id: 'yumurta', ad: 'Dev Yumurta',       alt: 'Yumurtayı Kır',   url: '', renk: ['#fff4d6', '#e0a96d'], hazir: false },
  { id: 'robrun',  ad: 'Hırsız Polis',      alt: 'Rob Run',         url: '', renk: ['#6fa8ff', '#ff3b3b'], hazir: false },
];
