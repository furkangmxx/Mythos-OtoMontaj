/**
 * PARSER.JSX
 * Illustrator Card Montage Automation Script
 * 
 * Artboard okuma, isim parse etme ve Front-Back eşleştirme
 * 
 * @version 1.0.0
 * @date 2026-01-17
 */

// ============================================================
// PARSER NAMESPACE
// ============================================================

var Parser = (function() {
    
    // --------------------------------------------------------
    // M3-01: ARTBOARD LİSTESİ ALMA
    // --------------------------------------------------------
    
    /**
     * Aktif dokümandaki tüm artboard'ları listeler
     * @param {Document} doc - Illustrator dökümanı
     * @returns {Array} [{index: 0, name: "A_F_S_10"}, ...]
     */
    function getArtboardList(doc) {
        var result = [];
        
        if (!doc || !doc.artboards) {
            return result;
        }
        
        for (var i = 0; i < doc.artboards.length; i++) {
            result.push({
                index: i,
                name: doc.artboards[i].name
            });
        }
        
        return result;
    }
    
    // --------------------------------------------------------
    // M3-02: ARTBOARD İSİM PARSER
    // --------------------------------------------------------
    
    /**
     * Artboard ismini parçalara ayırır
     * Format: [Harf]_[F/B]_[S/N]_[Varyasyon]
     * Örnek: "A_F_S_10" → {letter: "A", side: "F", signatureType: "S", variation: "10"}
     * 
     * @param {String} name - Artboard ismi
     * @returns {Object} CardInfo objesi
     */
    function parseArtboardName(name) {
        // Varsayılan sonuç (geçersiz)
        var result = {
            artboardName: name,
            letter: null,
            side: null,
            signatureType: null,
            variation: null,
            isValid: false,
            errorReason: null
        };
        
        // Boş isim kontrolü
        if (!name || name.length === 0) {
            result.errorReason = "Artboard ismi boş";
            return result;
        }
        
        // İsmi parçala
        var parts = name.split("_");
        
        // 4 parça olmalı
        if (parts.length !== 4) {
            result.errorReason = "Format hatası: 4 parça olmalı (Harf_F/B_S/N_Varyasyon), bulunan: " + parts.length;
            return result;
        }
        
        var letter = parts[0];
        var side = parts[1];
        var sigType = parts[2];
        var variation = parts[3];
        
        // Harf kontrolü (tek karakter, A-Z)
        if (letter.length !== 1 || !/^[A-Z]$/.test(letter)) {
            result.errorReason = "Harf geçersiz: '" + letter + "' (tek büyük harf olmalı A-Z)";
            return result;
        }
        
        // Side kontrolü (F veya B)
        if (side !== "F" && side !== "B") {
            result.errorReason = "Side geçersiz: '" + side + "' (F veya B olmalı)";
            return result;
        }
        
        // Signature type kontrolü (S veya N)
        if (sigType !== "S" && sigType !== "N") {
            result.errorReason = "Signature type geçersiz: '" + sigType + "' (S veya N olmalı)";
            return result;
        }
        
        // Varyasyon kontrolü (boş olmamalı)
        if (variation.length === 0) {
            result.errorReason = "Varyasyon boş olamaz";
            return result;
        }
        
        // Tüm kontrollerden geçti
        result.letter = letter;
        result.side = side;
        result.signatureType = sigType;
        result.variation = variation;
        result.isValid = true;
        
        return result;
    }
    
    /**
     * Eşleştirme anahtarı üretir
     * "A_F_S_10" → "A_S_10" (side hariç)
     */
    function getMatchingKey(cardInfo) {
        return cardInfo.letter + "_" + cardInfo.signatureType + "_" + cardInfo.variation;
    }
    
    // --------------------------------------------------------
    // M3-03: FRONT-BACK EŞLEŞTİRME
    // --------------------------------------------------------
    
    /**
     * Front ve Back artboard'larını eşleştirir
     * Aynı harf + aynı S/N + aynı varyasyon = eşleşir
     * 
     * @param {Array} cardInfoList - parseArtboardName sonuçları
     * @returns {Object} {matchedCards, unmatchedFronts, unmatchedBacks}
     */
    function matchFrontsAndBacks(cardInfoList) {
        var fronts = {};  // key → cardInfo
        var backs = {};   // key → cardInfo
        
        // Front ve Back'leri ayır
        for (var i = 0; i < cardInfoList.length; i++) {
            var card = cardInfoList[i];
            
            if (!card.isValid) continue;
            
            var key = getMatchingKey(card);
            
            if (card.side === "F") {
                fronts[key] = card;
            } else if (card.side === "B") {
                backs[key] = card;
            }
        }
        
        var matchedCards = [];
        var unmatchedFronts = [];
        var unmatchedBacks = [];
        
        // Front'ları dolaş, back'leri eşleştir
        for (var frontKey in fronts) {
            if (fronts.hasOwnProperty(frontKey)) {
                var frontCard = fronts[frontKey];
                var backCard = backs[frontKey] || null;
                
                matchedCards.push({
                    letter: frontCard.letter,
                    signatureType: frontCard.signatureType,
                    variation: frontCard.variation,
                    front: frontCard,
                    back: backCard,
                    hasBack: backCard !== null
                });
                
                if (!backCard) {
                    unmatchedFronts.push(frontCard);
                }
            }
        }
        
        // Back-only'leri bul (front'u olmayan back'ler)
        for (var backKey in backs) {
            if (backs.hasOwnProperty(backKey)) {
                if (!fronts[backKey]) {
                    unmatchedBacks.push(backs[backKey]);
                }
            }
        }
        
        // Artboard index sırasına göre sırala
        matchedCards.sort(function(a, b) {
            return a.front.artboardIndex - b.front.artboardIndex;
        });
        
        return {
            matchedCards: matchedCards,
            unmatchedFronts: unmatchedFronts,
            unmatchedBacks: unmatchedBacks
        };
    }
    
    // --------------------------------------------------------
    // M3-04: VARYASYON ANALİZİ
    // --------------------------------------------------------
    
    /**
     * Dokümandaki varyasyonları analiz eder
     * @param {Array} cardInfoList - parseArtboardName sonuçları
     * @returns {Object} {variations: [...], isMixed: Boolean}
     */
    function analyzeVariations(cardInfoList) {
        var variations = [];
        
        for (var i = 0; i < cardInfoList.length; i++) {
            var card = cardInfoList[i];
            if (card.isValid && card.variation) {
                if (!Utils.contains(variations, card.variation)) {
                    variations.push(card.variation);
                }
            }
        }
        
        return {
            variations: variations,
            isMixed: variations.length > 1
        };
    }
    
    // --------------------------------------------------------
    // M3-05: TAM ANALİZ FONKSİYONU
    // --------------------------------------------------------
    
    /**
     * Dökümanı tamamen analiz eder
     * @param {Document} doc - Illustrator dökümanı
     * @returns {Object} AnalysisResult (SPEC Section 2.3)
     */
    function analyzeDocument(doc) {
        var result = {
            totalArtboards: 0,
            frontCount: 0,
            backCount: 0,
            signatureCount: 0,
            nonSignatureCount: 0,
            variations: [],
            isMixedVariation: false,
            matchedCards: [],
            unmatchedFronts: [],
            unmatchedBacks: [],
            invalidArtboards: [],
            requiredMontageCount: 0,
            isValid: false,
            errors: []
        };
        
        // Döküman kontrolü
        if (!doc) {
            result.errors.push("Döküman bulunamadı");
            return result;
        }
        
        // Artboard listesini al
        var artboardList = getArtboardList(doc);
        result.totalArtboards = artboardList.length;
        
        if (artboardList.length === 0) {
            result.errors.push("Dokümanda artboard bulunamadı");
            return result;
        }
        
        // Her artboard'u parse et
        var cardInfoList = [];
        
        for (var i = 0; i < artboardList.length; i++) {
            var ab = artboardList[i];
            var cardInfo = parseArtboardName(ab.name);
            cardInfo.artboardIndex = ab.index;
            
            if (cardInfo.isValid) {
                cardInfoList.push(cardInfo);
                
                // Sayaçları güncelle
                if (cardInfo.side === "F") {
                    result.frontCount++;
                } else if (cardInfo.side === "B") {
                    result.backCount++;
                }
                
                if (cardInfo.signatureType === "S") {
                    result.signatureCount++;
                } else if (cardInfo.signatureType === "N") {
                    result.nonSignatureCount++;
                }
            } else {
                result.invalidArtboards.push({
                    index: ab.index,
                    name: ab.name,
                    reason: cardInfo.errorReason
                });
            }
        }
        
        // Hiç geçerli artboard yoksa
        if (cardInfoList.length === 0) {
            result.errors.push("Hiçbir artboard geçerli formatta değil");
            return result;
        }
        
        // Varyasyon analizi
        var varAnalysis = analyzeVariations(cardInfoList);
        result.variations = varAnalysis.variations;
        result.isMixedVariation = varAnalysis.isMixed;
        
        // Front-Back eşleştirme
        var matchResult = matchFrontsAndBacks(cardInfoList);
        result.matchedCards = matchResult.matchedCards;
        result.unmatchedFronts = matchResult.unmatchedFronts;
        result.unmatchedBacks = matchResult.unmatchedBacks;
        
        // Gerekli montaj sayısını hesapla
        result.requiredMontageCount = Math.ceil(result.matchedCards.length / 18);
        
        // Geçerlilik kontrolü
        result.isValid = result.errors.length === 0 && result.matchedCards.length > 0;
        
        return result;
    }
    
    // --------------------------------------------------------
    // M3-06: BAŞLANGIÇ NOKTASI İLE FİLTRELEME
    // --------------------------------------------------------
    
    /**
     * Seçilen başlangıç noktasından itibaren kartları filtreler
     * @param {Array} matchedCards - Eşleştirilmiş kartlar
     * @param {Number} startIndex - Başlangıç artboard index'i
     * @returns {Object} {filteredCards, skippedCount}
     */
    function filterFromStartPoint(matchedCards, startIndex) {
        // startIndex 0 veya undefined ise hiç filtreleme yapma
        if (!startIndex || startIndex === 0) {
            return {
                filteredCards: matchedCards,
                skippedCount: 0
            };
        }
        
        var filtered = [];
        var skipped = 0;
        
        for (var i = 0; i < matchedCards.length; i++) {
            var card = matchedCards[i];
            
            if (card.front.artboardIndex >= startIndex) {
                filtered.push(card);
            } else {
                skipped++;
            }
        }
        
        return {
            filteredCards: filtered,
            skippedCount: skipped
        };
    }
    
    /**
     * Front artboard'larının dropdown listesini oluşturur
     * @param {Array} matchedCards - Eşleştirilmiş kartlar
     * @returns {Array} [{text: "A_F_S_10", index: 0}, ...]
     */
    function getFrontDropdownList(matchedCards) {
        var list = [];
        
        // İlk seçenek: baştan başla
        list.push({
            text: "İlk karttan başla",
            index: 0
        });
        
        // Her front için seçenek ekle
        for (var i = 0; i < matchedCards.length; i++) {
            var card = matchedCards[i];
            list.push({
                text: card.front.artboardName + " (" + (i + 1) + ". kart)",
                index: card.front.artboardIndex
            });
        }
        
        return list;
    }
    
    // --------------------------------------------------------
    // PUBLIC API
    // --------------------------------------------------------
    
    return {
        // M3-01
        getArtboardList: getArtboardList,
        
        // M3-02
        parseArtboardName: parseArtboardName,
        getMatchingKey: getMatchingKey,
        
        // M3-03
        matchFrontsAndBacks: matchFrontsAndBacks,
        
        // M3-04
        analyzeVariations: analyzeVariations,
        
        // M3-05
        analyzeDocument: analyzeDocument,
        
        // M3-06
        filterFromStartPoint: filterFromStartPoint,
        getFrontDropdownList: getFrontDropdownList
    };
    
})();
