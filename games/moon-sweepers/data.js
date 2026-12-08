// ===== AY SÜPÜRÜCÜLERİ – TÜM DENGE VE İÇERİK BURADA =====
export const WORLD = { S: 256, N: 1024, SECTOR: 16, DENS: 1.0, BASE_R: 15, ST_R: 9, DAY_MIN: 12 };
// Ürün fiyatı ($/kg)
export const PRICE = { toz: 1, kum: 3, tugla: 7 };

// Malzeme Duvarı (kişisel aletler) – r: metre yarıçap, cap: kg, rate: saniyede darbe
export const TOOLS = [
  { id: 'dis', ad: 'Diş Fırçası', r: 0.28, cap: 0.5, rate: 16, fiyat: 0, renk: 0x3db8ff, tip: 'firca', acik: 'Şirketin sana verdiği tek şey. Kaybetme.' },
  { id: 'tirnak', ad: 'Tırnak Fırçası', r: 0.32, cap: 1, rate: 18, fiyat: 5, renk: 0xff7aa8, tip: 'firca', acik: 'Fark yok gibi. Belki de dolandırıldın.' },
  { id: 'el', ad: 'El Fırçası', r: 0.42, cap: 2.5, rate: 18, fiyat: 10, renk: 0xe8c06a, tip: 'firca', acik: 'Gözle görülür ufak bir fark.' },
  { id: 'ev', ad: 'Ev Süpürgesi', r: 0.6, cap: 6, rate: 18, fiyat: 30, renk: 0xd9d4c8, tip: 'supurge', acik: 'Sonunda gerçek bir fark!' },
  { id: 'insa', ad: 'İnşa Aleti', r: 0, cap: 0, rate: 0, fiyat: 40, renk: 0xffa31a, tip: 'cekic', acik: 'Konveyör, robot, makine kurmak için. (B: İnşa menüsü)' },
  { id: 'genis', ad: 'Geniş Süpürge', r: 0.95, cap: 12, rate: 18, fiyat: 75, renk: 0xff6a1f, tip: 'genis', acik: 'Sektörleri hızla temizler.' },
  { id: 'ekstra', ad: 'Ekstra Geniş Süpürge', r: 1.35, cap: 25, rate: 18, fiyat: 220, renk: 0xffffff, tip: 'genis', acik: 'Elle temizliğin zirvesi.' },
];

// Yükseltmeler (ekipçe ortak)
export const UPG = [
  { id: 'baslik', ad: 'Geniş Başlıklar', acik: 'Tüm fırça ve süpürgeler %15 daha geniş', max: 5, fiyat: l => 60 * 2.2 ** l },
  { id: 'hazne', ad: 'Büyük Hazne', acik: 'Alet kapasitesi +%30', max: 6, fiyat: l => 40 * 2.1 ** l },
  { id: 'hizli', ad: 'Hızlı Fırçalama', acik: 'Her darbe daha çok toz alır', max: 5, fiyat: l => 80 * 2.3 ** l },
  { id: 'bot', ad: 'Koşu Botları', acik: 'Yürüme hızı +%10', max: 5, fiyat: l => 50 * 2 ** l },
  { id: 'pazar', ad: 'Pazarlık', acik: 'Satış fiyatları +%10', max: 8, fiyat: l => 150 * 2.2 ** l },
  { id: 'motor', ad: 'Araç Motoru', acik: 'Araçlar %15 daha hızlı', max: 5, fiyat: l => 300 * 2.2 ** l },
  { id: 'depo', ad: 'Araç Deposu', acik: 'Araç deposu +%30', max: 5, fiyat: l => 400 * 2.2 ** l },
  { id: 'robot', ad: 'Robot Yazılımı', acik: 'Robot süpürge ve JONAS %20 hızlı', max: 5, fiyat: l => 800 * 2.3 ** l },
];

// İnşa menüsü – r: kaplama yarıçapı, guc: gereken (eksi = üretir)
export const BUILD = [
  { id: 'bant', ad: 'Konveyör Bandı', fiyat: 2, birim: 'metre', acik: 'Kapsülleri taşır. Ucu teslim noktasına değerse otomatik satılır. İki tıkla: başlangıç → bitiş.', r: 0.6 },
  { id: 'yukleyici', ad: 'Kapsül Yükleyici', fiyat: 25, acik: 'Yanında E: tüm yükünü tek seferde kapsülleyip banda koyar.', r: 0.9 },
  { id: 'robot1', ad: 'Robot Süpürge Mk I', fiyat: 150, acik: '6 m çevresini temizler, kapsülleri yanındaki banda verir.', r: 1.0, alan: 6, hiz: 1 },
  { id: 'robot2', ad: 'Robot Süpürge Mk II', fiyat: 600, acik: '10 m çevresini, daha hızlı temizler.', r: 1.2, alan: 10, hiz: 2.2 },
  { id: 'gunes', ad: 'Güneş Paneli', fiyat: 80, acik: 'Gündüz 10 m içindeki makinelere 1 güç verir. Gece çalışmaz!', r: 1.3, guc: -1 },
  { id: 'basinc', ad: 'Basınç Odası', fiyat: 500, acik: 'Toz kapsülünü sıkıştırıp ay kumuna çevirir (toz $1 → kum $3/kg). 1 güç.', r: 1.4, guc: 1, sure: 12, giren: 'toz', cikan: 'kum' },
  { id: 'pres', ad: 'Taş Pres', fiyat: 2500, acik: 'Kumu tuğlaya çevirir ($7/kg). 2 güç.', r: 1.6, guc: 2, sure: 15, giren: 'kum', cikan: 'tugla' },
  { id: 'garaj', ad: 'Garaj', fiyat: 300, acik: 'Araç satın alıp çıkarabilirsin. Araç yükünü burada da boşaltırsın.', r: 3.2 },
  { id: 'yuva', ad: 'J.O.N.A.S. Yuvası', fiyat: 5000, acik: 'JONAS örümcek robotlarının roketle toz gönderdiği yuva. Mesafe önemsiz.', r: 2.6 },
  { id: 'jonas', ad: 'J.O.N.A.S.', fiyat: 2000, acik: 'Kendi kendine en yakın tozlu sektöre yürür, temizler, tozu roketle yuvaya yollar.', r: 0.9, yuvaGerek: true },
];

export const VEH = [
  { id: 'itmeli', ad: 'İtmeli Süpürge', fiyat: 250, r: 0.75, cap: 100, hiz: 4.2, acik: 'Hantal ama 100 kg depo.' },
  { id: 'mil', ad: '1000-Mil Süpürge', fiyat: 1000, r: 1.25, cap: 500, hiz: 9, acik: 'Hızlı, 500 kg depo.' },
  { id: 'aysup', ad: 'Ay Süpürgesi', fiyat: 4000, r: 1.8, cap: 1200, hiz: 11, acik: 'Uzun yolculuklar için 1200 kg.' },
  { id: 'mega', ad: 'Megavakum Überdüper Çekici', fiyat: 15000, r: 3.2, cap: 4000, hiz: 10, acik: 'Uzaydan görünen temizlik.' },
];

export const FLAGS = ['Türkiye', 'KKTC', 'Japonya', 'Almanya', 'Fransa', 'İtalya', 'Ukrayna', 'Polonya', 'Hollanda', 'Endonezya', 'Avusturya', 'Nijerya'];

export const SOZLESME = [
  'MADDE 1 – Personel, Ay yüzeyinin TAMAMINI temizlemekle yükümlüdür.',
  'MADDE 2 – Şirket tarafından personele 1 (bir) adet diş fırçası verilir.',
  'MADDE 3 – Yol masrafları personele aittir. Uçan arabanın bataryası personelin sorunudur.',
  'MADDE 4 – Diş fırçasının kaybı halinde bedeli maaştan kesilir.',
  'MADDE 5 – Ay tozu kilosu 1$ üzerinden şirkete satılır. Pazarlık yapılmaz (yükseltme alınmadıkça).',
  'MADDE 6 – Mesai, Ay temizlenince biter. Ay temizlenmezse mesai bitmez.',
  'MADDE 7 – Bulunan bayraklar şirketindir, bulan personele küçük bir ikramiye verilir.',
  'MADDE 8 – Bu sözleşme imzalanmasa da geçerlidir.',
];
