# Seç və Tərcümə et

Brave və digər Chromium brauzerləri üçün extension. Səhifədə seçdiyin sözü və ya cümləni Azərbaycan dilinə (və ya ayarlarda seçdiyin başqa dilə) tərcümə edir.

*A browser extension that translates selected text, into Azerbaijani by default.*

## Quraşdırma

1. Repo səhifəsində **Code → Download ZIP** ilə kodu yüklə və aç, və ya klonla:
   ```bash
   git clone https://github.com/muradstein/translator-extension.git
   ```
2. `brave://extensions` (Chrome-da `chrome://extensions`) səhifəsini aç və **Developer mode**-u yandır.
3. **Load unpacked** bas və içində `manifest.json` olan qovluğu seç.
4. Əvvəldən açıq olan səhifələri refresh et.

Qovluğu sonra silmə: brauzer faylları oradan oxuyur.

## İstifadə

- Mətni seç və altında çıxan **Tərcümə et** düyməsini bas. `Esc` pəncərəni bağlayır.
- Və ya mətni seç, sağ klik et və **Tərcümə et** seç. Nəticə ayrıca pəncərədə açılır.
- Dilləri dəyişmək üçün extension ikonuna klik et. Mənbə dili avtomatik müəyyən olunur.

## Saytlarda işarələmə

Söz dəftərindəki tək sözlər başqa saytlarda sarı fonla rənglənir; üstünə gələndə tərcüməsi görünür. Öyrənilmiş sözlər (təkrar rejimində səviyyə 5) rənglənmir. Rəngləmə səhifənin üstündəki ayrıca, qapalı təbəqədə çəkilir: saytın HTML-i dəyişmir və saytın kodu hansı sözlərin rəngləndiyini görə bilmir. Söndürmək üçün: extension ikonu → **Saxladığım sözləri saytlarda rənglə**.

## Tələffüz

İngiliscə mətni seçəndə **Tərcümə et** düyməsinin yanında 🔊 düyməsi çıxır: mətni Amerika aksenti ilə oxuyur. Səs kompüterindəki sistem səslərindən götürülür (macOS-da adətən Samantha) və internetə sorğu getmir.

## Söz dəftəri

Tərcümə pəncərəsində **Yadda saxla** düyməsini bas. Siyahını görmək və ya söz silmək üçün extension ikonuna, sonra **Söz dəftərini aç** düyməsinə klik et. Sözlər yalnız sənin brauzerində saxlanılır; extension-u silsən, onlar da silinir.

## Təkrar rejimi

Extension ikonu → **Təkrar et**. Söz göstərilir, tərcüməni xatırla, **Göstər** bas və cavabını qiymətləndir. Bilmədiyin sözlər daha tez-tez çıxır. Klaviatura: `Space` göstərir, `1` "Bildim", `2` "Bilmədim".

## Yeni dil əlavə etmək

`src/languages.js` faylındakı siyahıya bir sətir yaz və extension-u yenilə:

```js
ja: "Yapon",
```

## Yeni tərcümə servisi əlavə etmək

1. `src/providers/` qovluğunda `translate({ text, source, target })` funksiyasını export edən fayl yarat. Funksiya `{ translation, detected }` qaytarmalıdır.
2. Onu `src/providers/index.js`-dəki siyahıya əlavə et. Servislər siyahıdakı sıra ilə yoxlanır.
3. Servisin ünvanını `manifest.json`-da `host_permissions`-a yaz.

## Məxfilik və limitlər

- Tərcümə etdiyin mətn Google Translate-ə, o cavab verməsə, [MyMemory](https://mymemory.translated.net)-yə göndərilir. Məxfi mətnləri tərcümə etmə.
- Google-un burada işlədilən endpoint-i rəsmi deyil: limit qoya və ya dayana bilər. MyMemory-nin gündəlik limiti var.
- Bir dəfəyə maksimum 5000 simvol tərcümə olunur.

## Lisenziya

[MIT](LICENSE)
