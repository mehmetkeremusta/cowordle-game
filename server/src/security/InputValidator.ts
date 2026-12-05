export class InputValidator {
  /**
   * Kullanıcı adı (Nickname) doğrulaması ve temizlenmesi
   */
  public static validateNickname(input: unknown): { isValid: boolean; sanitized: string; error?: string } {
    if (typeof input !== 'string') {
      return { isValid: false, sanitized: '', error: 'Kullanıcı adı metin formatında olmalıdır.' };
    }

    // HTML / Script etiketlerini ve zararlı karakterleri temizle
    const sanitized = input
      .trim()
      .replace(/[<>'"/\\&;`]/g, '')
      .trim()
      .slice(0, 15);

    if (sanitized.length < 2) {
      return { isValid: false, sanitized: '', error: 'Kullanıcı adı en az 2 karakter olmalıdır.' };
    }

    if (sanitized.length > 15) {
      return { isValid: false, sanitized: '', error: 'Kullanıcı adı en fazla 15 karakter olabilir.' };
    }

    return { isValid: true, sanitized };
  }

  /**
   * Tahmin kelimesi doğrulaması ve normalizasyonu
   */
  public static validateGuessWord(input: unknown, language: 'EN' | 'TR' = 'TR'): {
    isValid: boolean;
    normalized: string;
    error?: string;
  } {
    if (typeof input !== 'string') {
      return { isValid: false, normalized: '', error: 'Tahmin bir kelime olmalıdır.' };
    }

    const trimmed = input.trim();
    if (trimmed.length !== 5) {
      return { isValid: false, normalized: '', error: 'Tahmin tam 5 harfli olmalıdır.' };
    }

    const normalized = language === 'TR'
      ? trimmed
          .replace(/[âÂ]/g, 'A')
          .replace(/[îÎ]/g, 'İ')
          .replace(/[ûÛ]/g, 'U')
          .replace(/i/g, 'İ')
          .replace(/ı/g, 'I')
          .toLocaleUpperCase('tr-TR')
      : trimmed.toUpperCase();

    const regex = language === 'TR'
      ? /^[A-ZÇĞIİÖŞÜ]{5}$/
      : /^[A-Z]{5}$/;

    if (!regex.test(normalized)) {
      return { isValid: false, normalized: '', error: 'Tahmin yalnızca harflerden oluşmalıdır.' };
    }

    return { isValid: true, normalized };
  }

  /**
   * Satır indeksi doğrulaması
   */
  public static validateRowIndex(input: unknown): { isValid: boolean; index: number; error?: string } {
    if (typeof input !== 'number' || !Number.isInteger(input)) {
      return { isValid: false, index: -1, error: 'Geçersiz satır numarası.' };
    }

    if (input < 0 || input > 7) {
      return { isValid: false, index: -1, error: 'Satır numarası 0 ile 7 arasında olmalıdır.' };
    }

    return { isValid: true, index: input };
  }

  /**
   * Oda Kodu (Room ID) doğrulaması
   */
  public static validateRoomId(input: unknown): { isValid: boolean; roomId: string; error?: string } {
    if (typeof input !== 'string') {
      return { isValid: false, roomId: '', error: 'Oda kodu metin formatında olmalıdır.' };
    }

    const trimmed = input.trim().toUpperCase();
    // RoomManager uses an ambiguity-free alphabet and a six-character suffix.
    if (!/^WDL-[A-HJ-NP-Z2-9]{6}$/.test(trimmed)) {
      return { isValid: false, roomId: '', error: 'Geçersiz oda kodu formatı.' };
    }

    return { isValid: true, roomId: trimmed };
  }
}
