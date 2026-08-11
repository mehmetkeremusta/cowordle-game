import enTargets from '../dictionaries/target_words_en.json';
import enValid from '../dictionaries/valid_words_en.json';
import trTargets from '../dictionaries/target_words_tr.json';
import trValid from '../dictionaries/valid_words_tr.json';

export class DictionaryEngine {
  private static instance: DictionaryEngine;

  private enTargetWords: string[];
  private enValidSet: Set<string>;

  private trTargetWords: string[];
  private trValidSet: Set<string>;

  private constructor() {
    this.enTargetWords = enTargets;
    this.enValidSet = new Set(enValid);

    this.trTargetWords = trTargets;
    this.trValidSet = new Set(trValid);

    console.log(`[DictionaryEngine] 📖 Loaded dictionaries: EN (${this.enTargetWords.length} targets / ${this.enValidSet.size} valid), TR (${this.trTargetWords.length} targets / ${this.trValidSet.size} valid)`);
  }

  public static getInstance(): DictionaryEngine {
    if (!DictionaryEngine.instance) {
      DictionaryEngine.instance = new DictionaryEngine();
    }
    return DictionaryEngine.instance;
  }

  /**
   * Büyük/küçük harf ve Türkçe karakter normalizasyonu
   */
  public normalizeWord(word: string, language: 'EN' | 'TR'): string {
    if (!word) return '';
    const trimmed = word.trim();
    if (language === 'TR') {
      return trimmed
        .replace(/[âÂ]/g, 'A')
        .replace(/[îÎ]/g, 'İ')
        .replace(/[ûÛ]/g, 'U')
        .replace(/i/g, 'İ')
        .replace(/ı/g, 'I')
        .replace(/ğ/g, 'Ğ')
        .replace(/ü/g, 'Ü')
        .replace(/ş/g, 'Ş')
        .replace(/ö/g, 'Ö')
        .replace(/ç/g, 'Ç')
        .toLocaleUpperCase('tr-TR');
    }
    return trimmed.toUpperCase();
  }

  /**
   * Verilen kelimenin geçerli bir 5 harfli tahmin olup olmadığını $O(1)$ sürede kontrol eder
   */
  public isValidWord(word: string, language: 'EN' | 'TR'): boolean {
    const normalized = this.normalizeWord(word, language);
    if (normalized.length !== 5) return false;

    if (language === 'TR') {
      return this.trValidSet.has(normalized);
    }
    return this.enValidSet.has(normalized);
  }

  /**
   * Tur için rastgele bir hedef kelime seçer
   */
  public getRandomTargetWord(language: 'EN' | 'TR'): string {
    const pool = language === 'TR' ? this.trTargetWords : this.enTargetWords;
    if (!pool || pool.length === 0) {
      return language === 'TR' ? 'KALEM' : 'WORDS';
    }
    const randomIndex = Math.floor(Math.random() * pool.length);
    return pool[randomIndex];
  }

  /**
   * Belirtilen sayıda, birbirinden farklı (unique) rastgele kelimeler seçer
   */
  public getRandomTargetWords(language: 'EN' | 'TR', count: number): string[] {
    const pool = language === 'TR' ? this.trTargetWords : this.enTargetWords;
    if (!pool || pool.length === 0) {
      return Array(count).fill(language === 'TR' ? 'KALEM' : 'WORDS');
    }
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
  }

  /**
   * Günün kelimesi için deterministik kelime üretir (tarihe bağlı)
   */
  public getDailyWord(language: 'EN' | 'TR', date: Date = new Date()): string {
    const pool = language === 'TR' ? this.trTargetWords : this.enTargetWords;
    const dateKey = `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
    
    // Basit deterministik hash
    let hash = 0;
    for (let i = 0; i < dateKey.length; i++) {
      hash = (hash << 5) - hash + dateKey.charCodeAt(i);
      hash |= 0;
    }
    const index = Math.abs(hash) % pool.length;
    return pool[index];
  }
}
