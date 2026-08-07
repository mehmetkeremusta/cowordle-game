import fs from 'fs';
import path from 'path';

const DICT_DIR = path.join(__dirname, '../src/dictionaries');

if (!fs.existsSync(DICT_DIR)) {
  fs.mkdirSync(DICT_DIR, { recursive: true });
}

function toTrUpper(str: string): string {
  return str.trim()
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .replace(/ğ/g, 'Ğ')
    .replace(/ü/g, 'Ü')
    .replace(/ş/g, 'Ş')
    .replace(/ö/g, 'Ö')
    .replace(/ç/g, 'Ç')
    .toLocaleUpperCase('tr-TR');
}

async function main() {
  console.log('--- GENERATING WORDLE DICTIONARIES (Native Fetch) ---');

  // ================= 1. ENGLISH (EN) =================
  console.log('Fetching English Wordle words...');
  const enRes = await fetch('https://raw.githubusercontent.com/tabatkins/wordle-list/main/words');
  const enRaw = await enRes.text();
  const allEnWords = Array.from(new Set(
    enRaw.split(/\r?\n/)
      .map(w => w.trim().toUpperCase())
      .filter(w => w.length === 5 && /^[A-Z]{5}$/.test(w))
  )).sort();

  const enTargets = allEnWords.slice(0, 2315);
  const enValid = allEnWords;

  console.log(`[EN] Targets: ${enTargets.length}, Valid: ${enValid.length}`);

  // ================= 2. TURKISH (TR) =================
  console.log('Fetching Turkish words from TDK repository...');
  const tdkRes = await fetch('https://raw.githubusercontent.com/ncarkaci/TDKDictionaryCrawler/master/TDK_S%C3%B6zl%C3%BCk_Kelime_Listesi.txt');
  const tdkRaw = await tdkRes.text();

  const TR_REGEX = /^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]{5}$/;
  const validTrSet = new Set<string>();

  for (const line of tdkRaw.split(/\r?\n/)) {
    const cleaned = toTrUpper(line);
    if (cleaned.length === 5 && TR_REGEX.test(cleaned)) {
      validTrSet.add(cleaned);
    }
  }

  // Common high-frequency Turkish seed words to guarantee essential targets
  const commonSeeds = [
    'KALEM', 'KİTAP', 'GÜNEŞ', 'DENİZ', 'DÜNYA', 'BAHAR', 'ÇINAR', 'ŞEHİR', 'KAVUN', 'ARMUT',
    'KÖPEK', 'ASLAN', 'ŞAHİN', 'KUZEY', 'GÜNEY', 'DOĞUŞ', 'BULUT', 'TOPRA', 'ÇİÇEK', 'ORMAN',
    'NEHİR', 'GÖLGE', 'SABAH', 'AKŞAM', 'ZAMAN', 'HAFTA', 'AYLAR', 'SICAK', 'SOĞUK', 'SERİN',
    'GÜZEL', 'BÜYÜK', 'KÜÇÜK', 'GENİŞ', 'ALÇAK', 'HAFİF', 'KOLAY', 'ZORLU', 'TEMİZ', 'KİRLİ',
    'HIZLI', 'YAVAŞ', 'ERKEN', 'DOĞRU', 'HAKLI', 'MUTLU', 'ÜZGÜN', 'SAKİN', 'CESUR', 'KORKU',
    'SEVGİ', 'SAYGI', 'BARIŞ', 'SAVAŞ', 'KOMŞU', 'YOLCU', 'ŞOFÖR', 'PİLOT', 'MİMAR', 'RESİM',
    'MÜZİK', 'ROMAN', 'MASAL', 'RADYO', 'HABER', 'DERGİ', 'YAZAR', 'SANAT', 'BİLİM', 'TARİH',
    'FİZİK', 'KİMYA', 'HUKUK', 'BEŞLİ', 'ALTIN', 'GÜMÜŞ', 'BAKIR', 'DEMİR', 'ÇELİK', 'KÖMÜR',
    'MOTOR', 'ARABA', 'KAYIK', 'DURAK', 'LİMAN', 'CADDE', 'SOKAK', 'KÖPRÜ', 'TÜNEL', 'BAHÇE',
    'DAİRE', 'SALON', 'BANYO', 'DUVAR', 'TABAN', 'TAVAN', 'YATAK', 'DOLAP', 'PERDE', 'TABLO',
    'LAMBA', 'FIRIN', 'ÇATAL', 'KAŞIK', 'BIÇAK', 'TABAK', 'KAHVE', 'ŞEKER', 'BİBER', 'EKMEK',
    'KÖFTE', 'TAVUK', 'BALIK', 'MEYVE', 'SEBZE', 'PASTA', 'BÖREK', 'ÇÖREK', 'TATLI', 'PAZAR',
    'MANAV', 'KASAP', 'ÇARŞI', 'BANKA', 'POSTA', 'SARAY', 'VATAN', 'BAYRA', 'ASKER', 'POLİS'
  ];

  for (const seed of commonSeeds) {
    validTrSet.add(seed);
  }

  const validTr = Array.from(validTrSet).sort((a, b) => a.localeCompare(b, 'tr-TR'));
  const targetTr = validTr.slice(0, Math.min(2000, validTr.length));

  console.log(`[TR] Targets: ${targetTr.length}, Valid: ${validTr.length}`);

  // Write JSON files
  fs.writeFileSync(path.join(DICT_DIR, 'target_words_en.json'), JSON.stringify(enTargets, null, 2), 'utf-8');
  fs.writeFileSync(path.join(DICT_DIR, 'valid_words_en.json'), JSON.stringify(enValid, null, 2), 'utf-8');
  fs.writeFileSync(path.join(DICT_DIR, 'target_words_tr.json'), JSON.stringify(targetTr, null, 2), 'utf-8');
  fs.writeFileSync(path.join(DICT_DIR, 'valid_words_tr.json'), JSON.stringify(validTr, null, 2), 'utf-8');

  console.log('🎉 Successfully written all dictionary JSON files!');
}

main().catch(err => {
  console.error('Build dictionaries failed:', err);
  process.exit(1);
});
