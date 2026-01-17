/**
 * PLACER.JSX
 * Illustrator Card Montage Automation Script
 * 
 * Slot bulma, kart yerleştirme ve çoklu montaj yönetimi
 * 
 * @version 1.0.0
 * @date 2026-01-17
 */

// ============================================================
// PLACER NAMESPACE
// ============================================================

var Placer = (function() {
    
    // --------------------------------------------------------
    // M4-01: TEMPLATE VALİDASYONU
    // --------------------------------------------------------
    
    /**
     * Template dosyasının geçerliliğini kontrol eder
     * @param {Document} templateDoc - Template dökümanı
     * @returns {Object} {isValid: Boolean, errors: Array}
     */
    function validateTemplate(templateDoc) {
        var errors = [];
        
        // Döküman kontrolü
        if (!templateDoc) {
            errors.push("Template dökümanı açılamadı");
            return { isValid: false, errors: errors };
        }
        
        // Artboard sayısı kontrolü (en az 2 olmalı)
        if (templateDoc.artboards.length < 2) {
            errors.push("Template'de en az 2 artboard olmalı (FRONT ve BACK), bulunan: " + templateDoc.artboards.length);
        }
        
        // Slot kontrolü (1-18 arası)
        for (var i = 1; i <= 18; i++) {
            var slotNum = Utils.padZero(i, 2);
            
            var frontSlot = findItemByName(templateDoc, "FRONT_SLOT_" + slotNum + "_CONTENT");
            var backSlot = findItemByName(templateDoc, "BACK_SLOT_" + slotNum + "_CONTENT");
            
            if (!frontSlot) {
                errors.push("FRONT_SLOT_" + slotNum + "_CONTENT bulunamadı");
            }
            if (!backSlot) {
                errors.push("BACK_SLOT_" + slotNum + "_CONTENT bulunamadı");
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors: errors
        };
    }
    
    // --------------------------------------------------------
    // M4-02: SLOT BULMA FONKSİYONU
    // --------------------------------------------------------
    
    /**
     * İsme göre item bulur (recursive)
     * @param {Document|Layer|GroupItem} container - Aranacak konteyner
     * @param {String} name - Aranan isim
     * @returns {PageItem|null}
     */
    function findItemByName(container, name) {
        // Document ise layer'lardan başla
        if (container.typename === "Document") {
            for (var i = 0; i < container.layers.length; i++) {
                var result = findItemByName(container.layers[i], name);
                if (result) return result;
            }
            return null;
        }
        
        // Layer veya GroupItem ise pageItems'ı ara
        var items;
        if (container.typename === "Layer") {
            items = container.pageItems;
        } else if (container.typename === "GroupItem") {
            items = container.pageItems;
        } else {
            return null;
        }
        
        for (var j = 0; j < items.length; j++) {
            var item = items[j];
            
            // İsim eşleşiyor mu?
            if (item.name === name) {
                return item;
            }
            
            // GroupItem ise içine bak
            if (item.typename === "GroupItem") {
                var found = findItemByName(item, name);
                if (found) return found;
            }
        }
        
        return null;
    }
    
    /**
     * Slot content grubunu bulur
     * @param {Document} doc - Template dökümanı
     * @param {String} side - "FRONT" veya "BACK"
     * @param {Number} slotNumber - 1-18 arası
     * @returns {PageItem|null}
     */
    function findSlotContent(doc, side, slotNumber) {
        var slotName = side + "_SLOT_" + Utils.padZero(slotNumber, 2) + "_CONTENT";
        return findItemByName(doc, slotName);
    }
    
    // --------------------------------------------------------
    // M4-03: ARTBOARD İÇERİĞİNİ ALMA
    // --------------------------------------------------------
    
    /**
     * Belirli artboard'un sınırlarını alır
     * @param {Document} doc - Döküman
     * @param {Number} artboardIndex - Artboard index'i
     * @returns {Array} [left, top, right, bottom]
     */
    function getArtboardBounds(doc, artboardIndex) {
        var artboard = doc.artboards[artboardIndex];
        return artboard.artboardRect; // [left, top, right, bottom]
    }
    
    /**
     * Bir item'ın belirli artboard içinde olup olmadığını kontrol eder
     * @param {PageItem} item - Kontrol edilecek item
     * @param {Array} artboardBounds - Artboard sınırları
     * @returns {Boolean}
     */
    function isItemInArtboard(item, artboardBounds) {
        var itemBounds = item.geometricBounds; // [left, top, right, bottom]
        
        // Item'ın merkezi artboard içinde mi?
        var itemCenterX = (itemBounds[0] + itemBounds[2]) / 2;
        var itemCenterY = (itemBounds[1] + itemBounds[3]) / 2;
        
        var abLeft = artboardBounds[0];
        var abTop = artboardBounds[1];
        var abRight = artboardBounds[2];
        var abBottom = artboardBounds[3];
        
        return (itemCenterX >= abLeft && itemCenterX <= abRight &&
                itemCenterY <= abTop && itemCenterY >= abBottom);
    }
    
    /**
     * Belirli artboard'daki tüm page item'ları alır
     * @param {Document} doc - Döküman
     * @param {Number} artboardIndex - Artboard index'i
     * @returns {Array} PageItem dizisi
     */
    function getArtboardItems(doc, artboardIndex) {
        var artboardBounds = getArtboardBounds(doc, artboardIndex);
        var items = [];
        
        // Tüm layer'ları dolaş
        for (var i = 0; i < doc.layers.length; i++) {
            var layer = doc.layers[i];
            
            // Layer'daki tüm item'ları kontrol et
            for (var j = 0; j < layer.pageItems.length; j++) {
                var item = layer.pageItems[j];
                
                if (isItemInArtboard(item, artboardBounds)) {
                    items.push(item);
                }
            }
        }
        
        return items;
    }
    
    // --------------------------------------------------------
    // M4-04: TEK KART YERLEŞTİRME
    // --------------------------------------------------------
    
    /**
     * Bir kartı bir slot'a yerleştirir
     * @param {Document} sourceDoc - Kaynak döküman (kartlar)
     * @param {Number} artboardIndex - Kaynak artboard index'i
     * @param {Document} targetDoc - Hedef döküman (template)
     * @param {PageItem} slotContent - Hedef slot content grubu
     * @returns {Boolean} Başarılı mı
     */
    function placeCardInSlot(sourceDoc, artboardIndex, targetDoc, slotContent) {
        try {
            // 1. Kaynak artboard'daki item'ları al
            var sourceItems = getArtboardItems(sourceDoc, artboardIndex);
            
            if (sourceItems.length === 0) {
                return false;
            }
            
            // 2. Hedef slot'un merkezini hesapla
            var slotBounds = slotContent.geometricBounds;
            var slotCenterX = (slotBounds[0] + slotBounds[2]) / 2;
            var slotCenterY = (slotBounds[1] + slotBounds[3]) / 2;
            
            // 3. Kaynak item'ları hedef dökümanın aynı layer'ına kopyala
            var copiedItems = [];
            
            // Önce hedef dökümana geç
            app.activeDocument = targetDoc;
            
            // slot'un parent layer'ını bul
            var targetLayer = slotContent.layer;
            
            // TERS SIRADA kopyala - layer sırasını korumak için
            // (Illustrator'da üstteki item index 0, alttaki son index)
            // PLACEATEND kullanarak doğru sırayı koruyoruz
            for (var i = 0; i < sourceItems.length; i++) {
                var sourceItem = sourceItems[i];
                var copiedItem = sourceItem.duplicate(targetLayer, ElementPlacement.PLACEATEND);
                copiedItems.push(copiedItem);
            }
            
            // 4. Kopyalanan item'ların toplam bounds'unu hesapla
            var groupLeft = Infinity, groupTop = -Infinity;
            var groupRight = -Infinity, groupBottom = Infinity;
            
            for (var j = 0; j < copiedItems.length; j++) {
                var bounds = copiedItems[j].geometricBounds;
                if (bounds[0] < groupLeft) groupLeft = bounds[0];
                if (bounds[1] > groupTop) groupTop = bounds[1];
                if (bounds[2] > groupRight) groupRight = bounds[2];
                if (bounds[3] < groupBottom) groupBottom = bounds[3];
            }
            
            var groupCenterX = (groupLeft + groupRight) / 2;
            var groupCenterY = (groupTop + groupBottom) / 2;
            
            // 5. Center-to-center hizalama için delta hesapla
            var deltaX = slotCenterX - groupCenterX;
            var deltaY = slotCenterY - groupCenterY;
            
            // 6. Tüm kopyalanan item'ları taşı
            for (var k = 0; k < copiedItems.length; k++) {
                copiedItems[k].translate(deltaX, deltaY);
            }
            
            // 7. Item'ları grupla
            if (copiedItems.length > 0) {
                // Grup oluştur
                var newGroup = targetLayer.groupItems.add();
                newGroup.name = "Card_Content";
                
                // Item'ları TERS sırada gruba taşı (sırayı korumak için)
                for (var m = copiedItems.length - 1; m >= 0; m--) {
                    copiedItems[m].move(newGroup, ElementPlacement.PLACEATBEGINNING);
                }
            }
            
            return true;
            
        } catch (e) {
            return false;
        }
    }
    
    // --------------------------------------------------------
    // M4-05: MONTAJ DOSYASI OLUŞTURMA
    // --------------------------------------------------------
    
    /**
     * Montaj dosyası adı oluşturur
     * Format: [kaynak]_montaj_001_20260117_143052.ai
     */
    function generateMontageFileName(sourceDocName, montageIndex) {
        var baseName = Utils.getFileNameWithoutExtension(sourceDocName);
        var paddedIndex = Utils.padZero(montageIndex, 3);
        var timestamp = Utils.getTimestamp();
        
        return baseName + "_montaj_" + paddedIndex + "_" + timestamp + ".ai";
    }
    
    /**
     * Yeni montaj dosyası oluşturur (template'i kopyalar)
     * @param {String} templatePath - Template dosya yolu
     * @param {String} outputFolder - Çıktı klasörü
     * @param {Number} montageIndex - Montaj numarası (1, 2, 3...)
     * @param {String} sourceDocName - Kaynak döküman adı
     * @returns {Object} {success: Boolean, doc: Document, filePath: String, error: String}
     */
    function createMontageFile(templatePath, outputFolder, montageIndex, sourceDocName) {
        try {
            // 1. Dosya adını oluştur
            var fileName = generateMontageFileName(sourceDocName, montageIndex);
            var destPath = outputFolder + "/" + fileName;
            
            // 2. Template'i kopyala
            var copySuccess = Utils.copyFile(templatePath, destPath);
            if (!copySuccess) {
                return {
                    success: false,
                    doc: null,
                    filePath: null,
                    error: "Template kopyalanamadı"
                };
            }
            
            // 3. Kopyayı aç
            var montageFile = new File(destPath);
            var montageDoc = app.open(montageFile);
            
            return {
                success: true,
                doc: montageDoc,
                filePath: destPath,
                fileName: fileName,
                error: null
            };
            
        } catch (e) {
            return {
                success: false,
                doc: null,
                filePath: null,
                error: "Hata: " + e.message
            };
        }
    }
    
    // --------------------------------------------------------
    // M4-06: MONTAJ DÖNGÜSÜ (ANA LOOP)
    // --------------------------------------------------------
    
    /**
     * Placement state - montaj durumu
     */
    var PlacementState = {
        currentMontageIndex: 1,
        currentSlot: 1,
        montageDoc: null,
        cardsPlaced: 0,
        outputFiles: [],
        cancelled: false,
        skipAllMissingBacks: false
    };
    
    /**
     * State'i sıfırlar
     */
    function resetState() {
        PlacementState.currentMontageIndex = 1;
        PlacementState.currentSlot = 1;
        PlacementState.montageDoc = null;
        PlacementState.cardsPlaced = 0;
        PlacementState.outputFiles = [];
        PlacementState.cancelled = false;
        PlacementState.skipAllMissingBacks = false;
    }
    
    /**
     * Ana yerleştirme fonksiyonu
     * @param {Object} config - {templatePath, outputFolder, sourceDoc, sourceDocName}
     * @param {Array} matchedCards - Eşleştirilmiş kartlar
     * @param {Object} callbacks - {onProgress, onMontageComplete, onMissingBack, onEmptySlots}
     * @returns {Object} PlacementResult
     */
    function executePlacement(config, matchedCards, callbacks) {
        resetState();
        
        var startTime = new Date();
        var log = Utils.createLogObject();
        
        // Log başlangıç bilgileri
        log.timestamp = Utils.dateToISO(startTime);
        log.config.templatePath = config.templatePath;
        log.config.outputFolder = config.outputFolder;
        log.source.fileName = config.sourceDocName;
        
        // Output klasörünü oluştur
        Utils.ensureFolder(config.outputFolder);
        
        // İlk montaj dosyasını oluştur
        var montageResult = createMontageFile(
            config.templatePath,
            config.outputFolder,
            PlacementState.currentMontageIndex,
            config.sourceDocName
        );
        
        if (!montageResult.success) {
            Utils.addError(log, "file_error", montageResult.error);
            return {
                success: false,
                log: log,
                error: montageResult.error
            };
        }
        
        PlacementState.montageDoc = montageResult.doc;
        PlacementState.outputFiles.push({
            fileName: montageResult.fileName,
            path: montageResult.filePath,
            slotsFilled: 0,
            slotsEmpty: 18
        });
        
        // Kartları yerleştir
        for (var i = 0; i < matchedCards.length; i++) {
            // İptal kontrolü
            if (PlacementState.cancelled) {
                break;
            }
            
            var card = matchedCards[i];
            
            // Progress callback
            if (callbacks.onProgress) {
                callbacks.onProgress(i + 1, matchedCards.length, card.front.artboardName, PlacementState.currentMontageIndex);
            }
            
            // 18. slot doldu mu?
            if (PlacementState.currentSlot > 18) {
                // Önce kullanıcıya sor: devam mı?
                if (callbacks.onMontageComplete) {
                    var continueChoice = callbacks.onMontageComplete(PlacementState.currentMontageIndex);
                    if (!continueChoice) {
                        // Kullanıcı durdurmak istedi
                        PlacementState.cancelled = true;
                        break;
                    }
                }
                
                // Devam edecek - mevcut dosyayı kaydet VE KAPAT
                saveMontageDoc();
                PlacementState.montageDoc.close(SaveOptions.DONOTSAVECHANGES);
                
                // Yeni montaj dosyası oluştur
                PlacementState.currentMontageIndex++;
                PlacementState.currentSlot = 1;
                
                var newMontage = createMontageFile(
                    config.templatePath,
                    config.outputFolder,
                    PlacementState.currentMontageIndex,
                    config.sourceDocName
                );
                
                if (!newMontage.success) {
                    Utils.addError(log, "file_error", newMontage.error);
                    break;
                }
                
                PlacementState.montageDoc = newMontage.doc;
                PlacementState.outputFiles.push({
                    fileName: newMontage.fileName,
                    path: newMontage.filePath,
                    slotsFilled: 0,
                    slotsEmpty: 18
                });
            }
            
            // Front'u yerleştir
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", PlacementState.currentSlot);
            if (frontSlot) {
                app.activeDocument = config.sourceDoc;
                var frontSuccess = placeCardInSlot(
                    config.sourceDoc,
                    card.front.artboardIndex,
                    PlacementState.montageDoc,
                    frontSlot
                );
                
                if (frontSuccess) {
                    PlacementState.cardsPlaced++;
                    updateOutputFileStats(PlacementState.currentMontageIndex - 1, 1);
                }
            }
            
            // Back'i yerleştir (varsa)
            if (card.hasBack) {
                var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", PlacementState.currentSlot);
                if (backSlot) {
                    app.activeDocument = config.sourceDoc;
                    placeCardInSlot(
                        config.sourceDoc,
                        card.back.artboardIndex,
                        PlacementState.montageDoc,
                        backSlot
                    );
                }
            } else {
                // Back eksik
                if (!PlacementState.skipAllMissingBacks) {
                    if (callbacks.onMissingBack) {
                        var missingBackChoice = callbacks.onMissingBack(card.front.artboardName);
                        if (missingBackChoice.skipAll) {
                            PlacementState.skipAllMissingBacks = true;
                        }
                        if (!missingBackChoice.continue_) {
                            PlacementState.cancelled = true;
                            break;
                        }
                    }
                }
                Utils.addWarning(log, "missing_back", "Back bulunamadı", card.front.artboardName);
            }
            
            PlacementState.currentSlot++;
        }
        
        // Boş slot kontrolü - KAYDETMEDEN ÖNCE popup göster
        var lastFileIndex = PlacementState.outputFiles.length - 1;
        var emptySlots = PlacementState.outputFiles[lastFileIndex].slotsEmpty;
        
        if (emptySlots > 0 && !PlacementState.cancelled && callbacks.onEmptySlots) {
            var fillChoice = callbacks.onEmptySlots(emptySlots);
            
            // Fill progress callback
            var fillProgressCallback = null;
            if (callbacks.onFillProgress) {
                fillProgressCallback = callbacks.onFillProgress;
            }
            
            if (fillChoice === "random") {
                fillRemainingRandom(emptySlots, matchedCards, config.sourceDoc, log, fillProgressCallback);
            } else if (fillChoice === "last_card") {
                var lastCard = matchedCards[matchedCards.length - 1];
                fillWithLastCard(emptySlots, lastCard, config.sourceDoc, log, fillProgressCallback);
            }
            // "leave" ise bir şey yapma
        }
        
        // EN SONDA kaydet - tüm işlemler bittikten sonra
        if (PlacementState.montageDoc) {
            saveMontageDoc();
        }
        
        // Log tamamla
        var endTime = new Date();
        log.execution.startTime = Utils.dateToISO(startTime);
        log.execution.endTime = Utils.dateToISO(endTime);
        log.execution.durationSeconds = Math.round((endTime - startTime) / 1000);
        log.execution.status = PlacementState.cancelled ? "cancelled" : "completed";
        log.execution.cardsPlaced = PlacementState.cardsPlaced;
        log.execution.montageFilesCreated = PlacementState.outputFiles.length;
        log.output.files = PlacementState.outputFiles;
        
        // Log kaydet
        Utils.saveLog(log, config.outputFolder);
        
        return {
            success: !PlacementState.cancelled,
            cardsPlaced: PlacementState.cardsPlaced,
            montageFilesCreated: PlacementState.outputFiles.length,
            outputFiles: PlacementState.outputFiles,
            durationSeconds: log.execution.durationSeconds,
            log: log
        };
    }
    
    /**
     * Output dosya istatistiklerini günceller
     */
    function updateOutputFileStats(fileIndex, addedSlots) {
        if (PlacementState.outputFiles[fileIndex]) {
            PlacementState.outputFiles[fileIndex].slotsFilled += addedSlots;
            PlacementState.outputFiles[fileIndex].slotsEmpty -= addedSlots;
        }
    }
    
    /**
     * Mevcut montaj dökümanını kaydeder
     */
    function saveMontageDoc() {
        if (PlacementState.montageDoc) {
            try {
                PlacementState.montageDoc.save();
            } catch (e) {
                // Zaten kaydedilmiş olabilir
            }
        }
    }
    
    // --------------------------------------------------------
    // M4-07: BOŞ SLOT DOLDURMA MODLARI
    // --------------------------------------------------------
    
    /**
     * Boş slotları rastgele kartlarla doldurur
     */
    function fillRemainingRandom(emptySlotCount, matchedCards, sourceDoc, log, progressCallback) {
        if (matchedCards.length === 0) return;
        
        var startSlot = 19 - emptySlotCount; // Kaçıncı slottan başlayacak
        var frequency = {};
        
        for (var i = 0; i < emptySlotCount; i++) {
            // Rastgele kart seç
            var randomIndex = Math.floor(Math.random() * matchedCards.length);
            var card = matchedCards[randomIndex];
            
            var slotNum = startSlot + i;
            
            // Progress callback - 6 slotta bir güncelle
            if (progressCallback && (i % 6 === 0 || i === emptySlotCount - 1)) {
                progressCallback(i + 1, emptySlotCount, card.front.artboardName);
            }
            
            // Front yerleştir
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", slotNum);
            if (frontSlot) {
                app.activeDocument = sourceDoc;
                placeCardInSlot(sourceDoc, card.front.artboardIndex, PlacementState.montageDoc, frontSlot);
                updateOutputFileStats(PlacementState.outputFiles.length - 1, 1);
            }
            
            // Back yerleştir (varsa)
            if (card.hasBack) {
                var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", slotNum);
                if (backSlot) {
                    app.activeDocument = sourceDoc;
                    placeCardInSlot(sourceDoc, card.back.artboardIndex, PlacementState.montageDoc, backSlot);
                }
            }
            
            // Frekans takibi
            var cardKey = card.front.artboardName;
            frequency[cardKey] = (frequency[cardKey] || 0) + 1;
        }
        
        // Log'a yaz
        log.fillMode.used = true;
        log.fillMode.mode = "random";
        log.fillMode.details = {
            filledSlots: emptySlotCount,
            cardFrequency: frequency
        };
    }
    
    /**
     * Boş slotları son kartla doldurur
     */
    function fillWithLastCard(emptySlotCount, lastCard, sourceDoc, log, progressCallback) {
        var startSlot = 19 - emptySlotCount;
        
        for (var i = 0; i < emptySlotCount; i++) {
            var slotNum = startSlot + i;
            
            // Progress callback - 6 slotta bir güncelle
            if (progressCallback && (i % 6 === 0 || i === emptySlotCount - 1)) {
                progressCallback(i + 1, emptySlotCount, lastCard.front.artboardName);
            }
            
            // Front yerleştir
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", slotNum);
            if (frontSlot) {
                app.activeDocument = sourceDoc;
                placeCardInSlot(sourceDoc, lastCard.front.artboardIndex, PlacementState.montageDoc, frontSlot);
                updateOutputFileStats(PlacementState.outputFiles.length - 1, 1);
            }
            
            // Back yerleştir (varsa)
            if (lastCard.hasBack) {
                var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", slotNum);
                if (backSlot) {
                    app.activeDocument = sourceDoc;
                    placeCardInSlot(sourceDoc, lastCard.back.artboardIndex, PlacementState.montageDoc, backSlot);
                }
            }
        }
        
        // Log'a yaz
        log.fillMode.used = true;
        log.fillMode.mode = "last_card";
        log.fillMode.details = {
            filledSlots: emptySlotCount,
            cardFrequency: {}
        };
        log.fillMode.details.cardFrequency[lastCard.front.artboardName] = emptySlotCount;
    }
    
    /**
     * İşlemi iptal eder
     */
    function cancelPlacement() {
        PlacementState.cancelled = true;
    }
    
    /**
     * Mevcut montaj dökümanını döndürür
     */
    function getCurrentMontageDoc() {
        return PlacementState.montageDoc;
    }
    
    // --------------------------------------------------------
    // PUBLIC API
    // --------------------------------------------------------
    
    return {
        // M4-01
        validateTemplate: validateTemplate,
        
        // M4-02
        findItemByName: findItemByName,
        findSlotContent: findSlotContent,
        
        // M4-03
        getArtboardBounds: getArtboardBounds,
        getArtboardItems: getArtboardItems,
        
        // M4-04
        placeCardInSlot: placeCardInSlot,
        
        // M4-05
        generateMontageFileName: generateMontageFileName,
        createMontageFile: createMontageFile,
        
        // M4-06
        executePlacement: executePlacement,
        cancelPlacement: cancelPlacement,
        getCurrentMontageDoc: getCurrentMontageDoc,
        
        // M4-07
        fillRemainingRandom: fillRemainingRandom,
        fillWithLastCard: fillWithLastCard
    };
    
})();
