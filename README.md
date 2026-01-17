# Mythos Cards - Otomontaj

Adobe Illustrator için otomatik kart montaj scripti.

## Versiyon
**v1.2.0** - 17 Ocak 2026

## Özellikler

- ✅ Otomatik Front/Back eşleştirme
- ✅ 18 slot'luk montaj template'i desteği
- ✅ Çoklu montaj dosyası oluşturma
- ✅ Başlangıç noktası seçimi
- ✅ Boş slot doldurma seçenekleri (Random / Son Kart / Boş Bırak)
- ✅ Layer sırasını koruma
- ✅ JSON log dosyası oluşturma

## Kurulum

1. `Otomontaj.jsx` dosyasını bilgisayarınıza indirin
2. Herhangi bir klasöre kaydedin (örn: Belgeler/Illustrator Scripts/)

## Kullanım

### 1. Hazırlık

**Kaynak Dosya (Kartlar):**
- PDF veya AI formatında olmalı
- Artboard isimleri şu formatta olmalı: `[Harf]_[F/B]_[S/N]_[Varyasyon]`
  - Harf: A-Z (kart grubu)
  - F/B: Front veya Back
  - S/N: Signature veya Non-signature
  - Varyasyon: Herhangi bir metin (örn: 10, 05, base)
- Örnek: `A_F_S_10`, `A_B_S_10`, `B_F_N_05`

**Template Dosya (mon.ai):**
- 2 artboard: TEMPLATE_BACK ve TEMPLATE_FRONT
- Her artboard'da 18 slot
- Slot isimlendirme: `FRONT_SLOT_01_CONTENT`, `BACK_SLOT_01_CONTENT` ... `FRONT_SLOT_18_CONTENT`, `BACK_SLOT_18_CONTENT`

### 2. Script Çalıştırma

1. Illustrator'da kaynak dosyayı açın
2. File > Scripts > Other Script
3. `Otomontaj.jsx` dosyasını seçin
4. Açılan pencerede:
   - Template dosyasını seçin (Seç butonu)
   - Output klasörünü seçin (Seç butonu)
   - ANALİZ ET butonuna tıklayın
5. Analiz sonucunu kontrol edin
6. BAŞLAT butonuna tıklayın
7. İşlem tamamlandığında KLASÖR veya SON DOSYA butonuyla sonucu görün

## Çıktılar

### Montaj Dosyaları
```
[KaynakDosyaAdı]_montaj_001_[timestamp].ai
[KaynakDosyaAdı]_montaj_002_[timestamp].ai
...
```

### Log Dosyaları
```
output/logs/montage_log_[timestamp].json
```

Log dosyası şunları içerir:
- Kaynak dosya bilgileri
- Yerleştirilen kart sayısı
- Uyarılar ve hatalar
- İşlem süresi

## SSS

**S: Kartlar yanlış sırada görünüyor**
C: Bu sorun v1.2.0'da düzeltildi. Layer sırası korunuyor.

**S: İşlem çok uzun sürüyor**
C: Kaydetme işlemi sistem performansına bağlı. SSD disk kullanımı önerilir.

**S: "Template geçersiz" hatası alıyorum**
C: Template dosyasında 36 slot content grubu (18 front + 18 back) olduğundan emin olun.

## Gereksinimler

- Adobe Illustrator CC 2019 veya üstü
- Windows 10/11 veya macOS 10.14+

## Geliştirici

**GMX** - Mythos Cards

---

© 2026 Mythos Cards. Tüm hakları saklıdır.
