// Yeni dil əlavə etmək üçün bu siyahıya bir sətir yazmaq kifayətdir.
// Kodlar: https://cloud.google.com/translate/docs/languages
export const LANGUAGES = {
  az: "Azərbaycan",
  en: "İngilis",
  "zh-CN": "Çin (sadələşdirilmiş)",
  "zh-TW": "Çin (ənənəvi)",
  ru: "Rus",
  tr: "Türk",
  de: "Alman",
  fr: "Fransız",
};

// Mənbə dili "auto" olanda servis dili özü müəyyən edir.
export const AUTO = "auto";

export function languageName(code) {
  return LANGUAGES[code] ?? code;
}
