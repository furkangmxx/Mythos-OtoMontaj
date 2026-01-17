/**
 * ============================================================
 * MYTHOS CARDS - OTOMONTAJ
 * ============================================================
 * 
 * Adobe Illustrator icin otomatik kart montaj scripti
 * 
 * @version     1.2.0
 * @date        2026-01-17
 * @author      GMX
 * @company     Mythos Cards
 * 
 * Kullanim:
 * 1. Illustrator'da kart tasarimlarini iceren PDF/AI dosyasini acin
 * 2. File > Scripts > Other Script > Otomontaj.jsx
 * 3. Template ve output klasorunu secin
 * 4. Analiz Et > Baslat
 * 
 * Artboard isimlendirme formati:
 * [Harf]_[F/B]_[S/N]_[Varyasyon]
 * Ornek: A_F_S_10 (A harfi, Front, Signature, varyasyon 10)
 * 
 * ============================================================
 */

// ============================================================
// UTILS NAMESPACE
// ============================================================

var Utils = (function() {
    
    function padZero(num, length) {
        var str = String(num);
        while (str.length < length) {
            str = "0" + str;
        }
        return str;
    }
    
    function getTimestamp() {
        var now = new Date();
        var year = now.getFullYear();
        var month = padZero(now.getMonth() + 1, 2);
        var day = padZero(now.getDate(), 2);
        var hour = padZero(now.getHours(), 2);
        var minute = padZero(now.getMinutes(), 2);
        var second = padZero(now.getSeconds(), 2);
        return year + month + day + "_" + hour + minute + second;
    }
    
    function dateToISO(date) {
        if (!date) date = new Date();
        var year = date.getFullYear();
        var month = padZero(date.getMonth() + 1, 2);
        var day = padZero(date.getDate(), 2);
        var hour = padZero(date.getHours(), 2);
        var minute = padZero(date.getMinutes(), 2);
        var second = padZero(date.getSeconds(), 2);
        return year + "-" + month + "-" + day + "T" + hour + ":" + minute + ":" + second;
    }
    
    function trim(str) {
        if (str == null) return "";
        return String(str).replace(/^\s+|\s+$/g, "");
    }
    
    function contains(arr, value) {
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] === value) return true;
        }
        return false;
    }
    
    function unique(arr) {
        var result = [];
        for (var i = 0; i < arr.length; i++) {
            if (!contains(result, arr[i])) {
                result.push(arr[i]);
            }
        }
        return result;
    }
    
    function copyFile(sourcePath, destPath) {
        try {
            var sourceFile = new File(sourcePath);
            if (!sourceFile.exists) return false;
            var destFile = new File(destPath);
            return sourceFile.copy(destFile);
        } catch (e) {
            return false;
        }
    }
    
    function ensureFolder(folderPath) {
        try {
            var folder = new Folder(folderPath);
            if (!folder.exists) return folder.create();
            return true;
        } catch (e) {
            return false;
        }
    }
    
    function fileExists(path) {
        var file = new File(path);
        return file.exists;
    }
    
    function folderExists(path) {
        var folder = new Folder(path);
        return folder.exists;
    }
    
    function getFileNameWithoutExtension(path) {
        var file = new File(path);
        var name = file.name;
        var dotIndex = name.lastIndexOf(".");
        if (dotIndex > 0) return name.substring(0, dotIndex);
        return name;
    }
    
    function getParentFolder(path) {
        var file = new File(path);
        return file.parent.fsName;
    }
    
    // JSON Polyfill
    if (typeof JSON === "undefined") {
        JSON = {};
        JSON.stringify = function(obj) {
            var type = typeof obj;
            if (obj === null) return "null";
            if (type === "undefined") return undefined;
            if (type === "number" || type === "boolean") return String(obj);
            if (type === "string") {
                return '"' + obj.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') + '"';
            }
            if (obj instanceof Array) {
                var arrResult = [];
                for (var i = 0; i < obj.length; i++) {
                    arrResult.push(JSON.stringify(obj[i]));
                }
                return "[" + arrResult.join(",") + "]";
            }
            if (type === "object") {
                var objResult = [];
                for (var key in obj) {
                    if (obj.hasOwnProperty(key)) {
                        var val = JSON.stringify(obj[key]);
                        if (val !== undefined) {
                            objResult.push('"' + key + '":' + val);
                        }
                    }
                }
                return "{" + objResult.join(",") + "}";
            }
            return undefined;
        };
        JSON.parse = function(str) {
            try { return eval("(" + str + ")"); } 
            catch (e) { throw new Error("JSON parse error: " + e.message); }
        };
    }
    
    function createLogObject() {
        return {
            timestamp: "",
            version: "1.2.0",
            source: { fileName: "", totalArtboards: 0, frontCount: 0, backCount: 0 },
            config: { templatePath: "", outputFolder: "", startIndex: 0 },
            analysis: { variations: [], isMixedVariation: false, unmatchedFronts: [], unmatchedBacks: [], invalidArtboards: [] },
            execution: { startTime: "", endTime: "", durationSeconds: 0, status: "", cardsPlaced: 0, montageFilesCreated: 0, warnings: [], errors: [] },
            output: { files: [] },
            fillMode: { used: false, mode: null, details: null }
        };
    }
    
    function addWarning(log, type, message, cardName) {
        log.execution.warnings.push({ type: type, message: message, cardName: cardName || "" });
    }
    
    function addError(log, type, message) {
        log.execution.errors.push({ type: type, message: message, stack: null });
    }
    
    function saveLog(logData, outputFolder) {
        try {
            var logsFolder = outputFolder + "/logs";
            ensureFolder(logsFolder);
            var timestamp = getTimestamp();
            var fileName = "montage_log_" + timestamp + ".json";
            var logFile = new File(logsFolder + "/" + fileName);
            var jsonString = JSON.stringify(logData);
            logFile.encoding = "UTF-8";
            logFile.open("w");
            logFile.write(jsonString);
            logFile.close();
            return logFile.fsName;
        } catch (e) {
            return null;
        }
    }
    
    function openFolder(folderPath) {
        try {
            var folder = new Folder(folderPath);
            if (folder.exists) { folder.execute(); return true; }
            return false;
        } catch (e) { return false; }
    }
    
    function openFile(filePath) {
        try {
            var file = new File(filePath);
            if (file.exists) { file.execute(); return true; }
            return false;
        } catch (e) { return false; }
    }
    
    return {
        padZero: padZero, getTimestamp: getTimestamp, dateToISO: dateToISO, trim: trim,
        contains: contains, unique: unique, copyFile: copyFile, ensureFolder: ensureFolder,
        fileExists: fileExists, folderExists: folderExists, getFileNameWithoutExtension: getFileNameWithoutExtension,
        getParentFolder: getParentFolder, createLogObject: createLogObject, addWarning: addWarning,
        addError: addError, saveLog: saveLog, openFolder: openFolder, openFile: openFile
    };
})();

// ============================================================
// PARSER NAMESPACE
// ============================================================

var Parser = (function() {
    
    function getArtboardList(doc) {
        var result = [];
        if (!doc || !doc.artboards) return result;
        for (var i = 0; i < doc.artboards.length; i++) {
            result.push({ index: i, name: doc.artboards[i].name });
        }
        return result;
    }
    
    function parseArtboardName(name) {
        var result = { artboardName: name, letter: null, side: null, signatureType: null, variation: null, isValid: false, errorReason: null };
        if (!name || name.length === 0) { result.errorReason = "Artboard ismi bos"; return result; }
        var parts = name.split("_");
        if (parts.length !== 4) { result.errorReason = "Format hatasi: 4 parca olmali"; return result; }
        var letter = parts[0], side = parts[1], sigType = parts[2], variation = parts[3];
        if (letter.length !== 1 || !/^[A-Z]$/.test(letter)) { result.errorReason = "Harf gecersiz"; return result; }
        if (side !== "F" && side !== "B") { result.errorReason = "Side gecersiz"; return result; }
        if (sigType !== "S" && sigType !== "N") { result.errorReason = "Signature type gecersiz"; return result; }
        if (variation.length === 0) { result.errorReason = "Varyasyon bos"; return result; }
        result.letter = letter; result.side = side; result.signatureType = sigType; result.variation = variation; result.isValid = true;
        return result;
    }
    
    function getMatchingKey(cardInfo) {
        return cardInfo.letter + "_" + cardInfo.signatureType + "_" + cardInfo.variation;
    }
    
    function matchFrontsAndBacks(cardInfoList) {
        var fronts = {}, backs = {};
        for (var i = 0; i < cardInfoList.length; i++) {
            var card = cardInfoList[i];
            if (!card.isValid) continue;
            var key = getMatchingKey(card);
            if (card.side === "F") fronts[key] = card;
            else if (card.side === "B") backs[key] = card;
        }
        var matchedCards = [], unmatchedFronts = [], unmatchedBacks = [];
        for (var frontKey in fronts) {
            if (fronts.hasOwnProperty(frontKey)) {
                var frontCard = fronts[frontKey];
                var backCard = backs[frontKey] || null;
                matchedCards.push({ letter: frontCard.letter, signatureType: frontCard.signatureType, variation: frontCard.variation, front: frontCard, back: backCard, hasBack: backCard !== null });
                if (!backCard) unmatchedFronts.push(frontCard);
            }
        }
        for (var backKey in backs) {
            if (backs.hasOwnProperty(backKey)) {
                if (!fronts[backKey]) unmatchedBacks.push(backs[backKey]);
            }
        }
        matchedCards.sort(function(a, b) { return a.front.artboardIndex - b.front.artboardIndex; });
        return { matchedCards: matchedCards, unmatchedFronts: unmatchedFronts, unmatchedBacks: unmatchedBacks };
    }
    
    function analyzeVariations(cardInfoList) {
        var variations = [];
        for (var i = 0; i < cardInfoList.length; i++) {
            var card = cardInfoList[i];
            if (card.isValid && card.variation && !Utils.contains(variations, card.variation)) {
                variations.push(card.variation);
            }
        }
        return { variations: variations, isMixed: variations.length > 1 };
    }
    
    function analyzeDocument(doc) {
        var result = { totalArtboards: 0, frontCount: 0, backCount: 0, signatureCount: 0, nonSignatureCount: 0, variations: [], isMixedVariation: false, matchedCards: [], unmatchedFronts: [], unmatchedBacks: [], invalidArtboards: [], requiredMontageCount: 0, isValid: false, errors: [] };
        if (!doc) { result.errors.push("Dokuman bulunamadi"); return result; }
        var artboardList = getArtboardList(doc);
        result.totalArtboards = artboardList.length;
        if (artboardList.length === 0) { result.errors.push("Artboard bulunamadi"); return result; }
        var cardInfoList = [];
        for (var i = 0; i < artboardList.length; i++) {
            var ab = artboardList[i];
            var cardInfo = parseArtboardName(ab.name);
            cardInfo.artboardIndex = ab.index;
            if (cardInfo.isValid) {
                cardInfoList.push(cardInfo);
                if (cardInfo.side === "F") result.frontCount++; else if (cardInfo.side === "B") result.backCount++;
                if (cardInfo.signatureType === "S") result.signatureCount++; else if (cardInfo.signatureType === "N") result.nonSignatureCount++;
            } else {
                result.invalidArtboards.push({ index: ab.index, name: ab.name, reason: cardInfo.errorReason });
            }
        }
        if (cardInfoList.length === 0) { result.errors.push("Gecerli artboard yok"); return result; }
        var varAnalysis = analyzeVariations(cardInfoList);
        result.variations = varAnalysis.variations;
        result.isMixedVariation = varAnalysis.isMixed;
        var matchResult = matchFrontsAndBacks(cardInfoList);
        result.matchedCards = matchResult.matchedCards;
        result.unmatchedFronts = matchResult.unmatchedFronts;
        result.unmatchedBacks = matchResult.unmatchedBacks;
        result.requiredMontageCount = Math.ceil(result.matchedCards.length / 18);
        result.isValid = result.errors.length === 0 && result.matchedCards.length > 0;
        return result;
    }
    
    function filterFromStartPoint(matchedCards, startIndex) {
        if (!startIndex || startIndex === 0) return { filteredCards: matchedCards, skippedCount: 0 };
        var filtered = [], skipped = 0;
        for (var i = 0; i < matchedCards.length; i++) {
            if (matchedCards[i].front.artboardIndex >= startIndex) filtered.push(matchedCards[i]);
            else skipped++;
        }
        return { filteredCards: filtered, skippedCount: skipped };
    }
    
    function getFrontDropdownList(matchedCards) {
        var list = [{ text: "Ilk karttan basla", index: 0 }];
        for (var i = 0; i < matchedCards.length; i++) {
            list.push({ text: matchedCards[i].front.artboardName + " (" + (i + 1) + ". kart)", index: matchedCards[i].front.artboardIndex });
        }
        return list;
    }
    
    return {
        getArtboardList: getArtboardList, parseArtboardName: parseArtboardName, getMatchingKey: getMatchingKey,
        matchFrontsAndBacks: matchFrontsAndBacks, analyzeVariations: analyzeVariations, analyzeDocument: analyzeDocument,
        filterFromStartPoint: filterFromStartPoint, getFrontDropdownList: getFrontDropdownList
    };
})();

// ============================================================
// PLACER NAMESPACE
// ============================================================

var Placer = (function() {
    
    function validateTemplate(templateDoc) {
        var errors = [];
        if (!templateDoc) { errors.push("Template acilamadi"); return { isValid: false, errors: errors }; }
        if (templateDoc.artboards.length < 2) { errors.push("En az 2 artboard olmali"); }
        for (var i = 1; i <= 18; i++) {
            var slotNum = Utils.padZero(i, 2);
            if (!findItemByName(templateDoc, "FRONT_SLOT_" + slotNum + "_CONTENT")) errors.push("FRONT_SLOT_" + slotNum + "_CONTENT bulunamadi");
            if (!findItemByName(templateDoc, "BACK_SLOT_" + slotNum + "_CONTENT")) errors.push("BACK_SLOT_" + slotNum + "_CONTENT bulunamadi");
        }
        return { isValid: errors.length === 0, errors: errors };
    }
    
    function findItemByName(container, name) {
        if (container.typename === "Document") {
            for (var i = 0; i < container.layers.length; i++) {
                var result = findItemByName(container.layers[i], name);
                if (result) return result;
            }
            return null;
        }
        var items = (container.typename === "Layer" || container.typename === "GroupItem") ? container.pageItems : null;
        if (!items) return null;
        for (var j = 0; j < items.length; j++) {
            var item = items[j];
            if (item.name === name) return item;
            if (item.typename === "GroupItem") {
                var found = findItemByName(item, name);
                if (found) return found;
            }
        }
        return null;
    }
    
    function findSlotContent(doc, side, slotNumber) {
        return findItemByName(doc, side + "_SLOT_" + Utils.padZero(slotNumber, 2) + "_CONTENT");
    }
    
    function getArtboardBounds(doc, artboardIndex) {
        return doc.artboards[artboardIndex].artboardRect;
    }
    
    function isItemInArtboard(item, artboardBounds) {
        var itemBounds = item.geometricBounds;
        var itemCenterX = (itemBounds[0] + itemBounds[2]) / 2;
        var itemCenterY = (itemBounds[1] + itemBounds[3]) / 2;
        return (itemCenterX >= artboardBounds[0] && itemCenterX <= artboardBounds[2] && itemCenterY <= artboardBounds[1] && itemCenterY >= artboardBounds[3]);
    }
    
    function getArtboardItems(doc, artboardIndex) {
        var artboardBounds = getArtboardBounds(doc, artboardIndex);
        var items = [];
        for (var i = 0; i < doc.layers.length; i++) {
            for (var j = 0; j < doc.layers[i].pageItems.length; j++) {
                var item = doc.layers[i].pageItems[j];
                if (isItemInArtboard(item, artboardBounds)) items.push(item);
            }
        }
        return items;
    }
    
    function placeCardInSlot(sourceDoc, artboardIndex, targetDoc, slotContent) {
        try {
            var sourceItems = getArtboardItems(sourceDoc, artboardIndex);
            if (sourceItems.length === 0) return false;
            var slotBounds = slotContent.geometricBounds;
            var slotCenterX = (slotBounds[0] + slotBounds[2]) / 2;
            var slotCenterY = (slotBounds[1] + slotBounds[3]) / 2;
            var copiedItems = [];
            app.activeDocument = targetDoc;
            var targetLayer = slotContent.layer;
            for (var i = 0; i < sourceItems.length; i++) {
                copiedItems.push(sourceItems[i].duplicate(targetLayer, ElementPlacement.PLACEATEND));
            }
            var groupLeft = Infinity, groupTop = -Infinity, groupRight = -Infinity, groupBottom = Infinity;
            for (var j = 0; j < copiedItems.length; j++) {
                var bounds = copiedItems[j].geometricBounds;
                if (bounds[0] < groupLeft) groupLeft = bounds[0];
                if (bounds[1] > groupTop) groupTop = bounds[1];
                if (bounds[2] > groupRight) groupRight = bounds[2];
                if (bounds[3] < groupBottom) groupBottom = bounds[3];
            }
            var deltaX = slotCenterX - (groupLeft + groupRight) / 2;
            var deltaY = slotCenterY - (groupTop + groupBottom) / 2;
            for (var k = 0; k < copiedItems.length; k++) copiedItems[k].translate(deltaX, deltaY);
            if (copiedItems.length > 0) {
                var newGroup = targetLayer.groupItems.add();
                newGroup.name = "Card_Content";
                for (var m = copiedItems.length - 1; m >= 0; m--) copiedItems[m].move(newGroup, ElementPlacement.PLACEATBEGINNING);
            }
            return true;
        } catch (e) { return false; }
    }
    
    function generateMontageFileName(sourceDocName, montageIndex) {
        return Utils.getFileNameWithoutExtension(sourceDocName) + "_montaj_" + Utils.padZero(montageIndex, 3) + "_" + Utils.getTimestamp() + ".ai";
    }
    
    function createMontageFile(templatePath, outputFolder, montageIndex, sourceDocName) {
        try {
            var fileName = generateMontageFileName(sourceDocName, montageIndex);
            var destPath = outputFolder + "/" + fileName;
            if (!Utils.copyFile(templatePath, destPath)) return { success: false, error: "Template kopyalanamadi" };
            var montageDoc = app.open(new File(destPath));
            return { success: true, doc: montageDoc, filePath: destPath, fileName: fileName, error: null };
        } catch (e) { return { success: false, error: e.message }; }
    }
    
    var PlacementState = { currentMontageIndex: 1, currentSlot: 1, montageDoc: null, cardsPlaced: 0, outputFiles: [], cancelled: false, skipAllMissingBacks: false };
    
    function resetState() {
        PlacementState.currentMontageIndex = 1; PlacementState.currentSlot = 1; PlacementState.montageDoc = null;
        PlacementState.cardsPlaced = 0; PlacementState.outputFiles = []; PlacementState.cancelled = false; PlacementState.skipAllMissingBacks = false;
    }
    
    function updateOutputFileStats(fileIndex, addedSlots) {
        if (PlacementState.outputFiles[fileIndex]) {
            PlacementState.outputFiles[fileIndex].slotsFilled += addedSlots;
            PlacementState.outputFiles[fileIndex].slotsEmpty -= addedSlots;
        }
    }
    
    function saveMontageDoc() {
        if (PlacementState.montageDoc) { try { PlacementState.montageDoc.save(); } catch (e) {} }
    }
    
    function fillRemainingRandom(emptySlotCount, matchedCards, sourceDoc, log, progressCallback) {
        if (matchedCards.length === 0) return;
        var startSlot = 19 - emptySlotCount, frequency = {};
        for (var i = 0; i < emptySlotCount; i++) {
            var randomIndex = Math.floor(Math.random() * matchedCards.length);
            var card = matchedCards[randomIndex];
            var slotNum = startSlot + i;
            if (progressCallback && (i % 6 === 0 || i === emptySlotCount - 1)) progressCallback(i + 1, emptySlotCount, card.front.artboardName);
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", slotNum);
            if (frontSlot) { app.activeDocument = sourceDoc; placeCardInSlot(sourceDoc, card.front.artboardIndex, PlacementState.montageDoc, frontSlot); updateOutputFileStats(PlacementState.outputFiles.length - 1, 1); }
            if (card.hasBack) { var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", slotNum); if (backSlot) { app.activeDocument = sourceDoc; placeCardInSlot(sourceDoc, card.back.artboardIndex, PlacementState.montageDoc, backSlot); } }
            frequency[card.front.artboardName] = (frequency[card.front.artboardName] || 0) + 1;
        }
        log.fillMode.used = true; log.fillMode.mode = "random"; log.fillMode.details = { filledSlots: emptySlotCount, cardFrequency: frequency };
    }
    
    function fillWithLastCard(emptySlotCount, lastCard, sourceDoc, log, progressCallback) {
        var startSlot = 19 - emptySlotCount;
        for (var i = 0; i < emptySlotCount; i++) {
            var slotNum = startSlot + i;
            if (progressCallback && (i % 6 === 0 || i === emptySlotCount - 1)) progressCallback(i + 1, emptySlotCount, lastCard.front.artboardName);
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", slotNum);
            if (frontSlot) { app.activeDocument = sourceDoc; placeCardInSlot(sourceDoc, lastCard.front.artboardIndex, PlacementState.montageDoc, frontSlot); updateOutputFileStats(PlacementState.outputFiles.length - 1, 1); }
            if (lastCard.hasBack) { var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", slotNum); if (backSlot) { app.activeDocument = sourceDoc; placeCardInSlot(sourceDoc, lastCard.back.artboardIndex, PlacementState.montageDoc, backSlot); } }
        }
        log.fillMode.used = true; log.fillMode.mode = "last_card"; log.fillMode.details = { filledSlots: emptySlotCount, cardFrequency: {} };
        log.fillMode.details.cardFrequency[lastCard.front.artboardName] = emptySlotCount;
    }
    
    function executePlacement(config, matchedCards, callbacks) {
        resetState();
        var startTime = new Date();
        var log = Utils.createLogObject();
        log.timestamp = Utils.dateToISO(startTime);
        log.config.templatePath = config.templatePath;
        log.config.outputFolder = config.outputFolder;
        log.source.fileName = config.sourceDocName;
        Utils.ensureFolder(config.outputFolder);
        
        var montageResult = createMontageFile(config.templatePath, config.outputFolder, PlacementState.currentMontageIndex, config.sourceDocName);
        if (!montageResult.success) { Utils.addError(log, "file_error", montageResult.error); return { success: false, log: log, error: montageResult.error }; }
        PlacementState.montageDoc = montageResult.doc;
        PlacementState.outputFiles.push({ fileName: montageResult.fileName, path: montageResult.filePath, slotsFilled: 0, slotsEmpty: 18 });
        
        for (var i = 0; i < matchedCards.length; i++) {
            if (PlacementState.cancelled) break;
            var card = matchedCards[i];
            if (callbacks.onProgress) callbacks.onProgress(i + 1, matchedCards.length, card.front.artboardName, PlacementState.currentMontageIndex);
            
            if (PlacementState.currentSlot > 18) {
                if (callbacks.onMontageComplete) {
                    if (!callbacks.onMontageComplete(PlacementState.currentMontageIndex)) { PlacementState.cancelled = true; break; }
                }
                saveMontageDoc();
                PlacementState.montageDoc.close(SaveOptions.DONOTSAVECHANGES);
                PlacementState.currentMontageIndex++; PlacementState.currentSlot = 1;
                var newMontage = createMontageFile(config.templatePath, config.outputFolder, PlacementState.currentMontageIndex, config.sourceDocName);
                if (!newMontage.success) { Utils.addError(log, "file_error", newMontage.error); break; }
                PlacementState.montageDoc = newMontage.doc;
                PlacementState.outputFiles.push({ fileName: newMontage.fileName, path: newMontage.filePath, slotsFilled: 0, slotsEmpty: 18 });
            }
            
            var frontSlot = findSlotContent(PlacementState.montageDoc, "FRONT", PlacementState.currentSlot);
            if (frontSlot) { app.activeDocument = config.sourceDoc; if (placeCardInSlot(config.sourceDoc, card.front.artboardIndex, PlacementState.montageDoc, frontSlot)) { PlacementState.cardsPlaced++; updateOutputFileStats(PlacementState.currentMontageIndex - 1, 1); } }
            if (card.hasBack) { var backSlot = findSlotContent(PlacementState.montageDoc, "BACK", PlacementState.currentSlot); if (backSlot) { app.activeDocument = config.sourceDoc; placeCardInSlot(config.sourceDoc, card.back.artboardIndex, PlacementState.montageDoc, backSlot); } }
            else {
                if (!PlacementState.skipAllMissingBacks && callbacks.onMissingBack) {
                    var missingBackChoice = callbacks.onMissingBack(card.front.artboardName);
                    if (missingBackChoice.skipAll) PlacementState.skipAllMissingBacks = true;
                    if (!missingBackChoice.continue_) { PlacementState.cancelled = true; break; }
                }
                Utils.addWarning(log, "missing_back", "Back bulunamadi", card.front.artboardName);
            }
            PlacementState.currentSlot++;
        }
        
        var lastFileIndex = PlacementState.outputFiles.length - 1;
        var emptySlots = PlacementState.outputFiles[lastFileIndex].slotsEmpty;
        if (emptySlots > 0 && !PlacementState.cancelled && callbacks.onEmptySlots) {
            var fillChoice = callbacks.onEmptySlots(emptySlots);
            var fillProgressCallback = callbacks.onFillProgress || null;
            if (fillChoice === "random") fillRemainingRandom(emptySlots, matchedCards, config.sourceDoc, log, fillProgressCallback);
            else if (fillChoice === "last_card") fillWithLastCard(emptySlots, matchedCards[matchedCards.length - 1], config.sourceDoc, log, fillProgressCallback);
        }
        
        if (PlacementState.montageDoc) saveMontageDoc();
        
        var endTime = new Date();
        log.execution.startTime = Utils.dateToISO(startTime);
        log.execution.endTime = Utils.dateToISO(endTime);
        log.execution.durationSeconds = Math.round((endTime - startTime) / 1000);
        log.execution.status = PlacementState.cancelled ? "cancelled" : "completed";
        log.execution.cardsPlaced = PlacementState.cardsPlaced;
        log.execution.montageFilesCreated = PlacementState.outputFiles.length;
        log.output.files = PlacementState.outputFiles;
        Utils.saveLog(log, config.outputFolder);
        
        return { success: !PlacementState.cancelled, cardsPlaced: PlacementState.cardsPlaced, montageFilesCreated: PlacementState.outputFiles.length, outputFiles: PlacementState.outputFiles, durationSeconds: log.execution.durationSeconds, log: log };
    }
    
    return {
        validateTemplate: validateTemplate, findItemByName: findItemByName, findSlotContent: findSlotContent,
        getArtboardBounds: getArtboardBounds, getArtboardItems: getArtboardItems, placeCardInSlot: placeCardInSlot,
        generateMontageFileName: generateMontageFileName, createMontageFile: createMontageFile, executePlacement: executePlacement,
        cancelPlacement: function() { PlacementState.cancelled = true; }, getCurrentMontageDoc: function() { return PlacementState.montageDoc; }
    };
})();

// ============================================================
// MAIN - UI
// ============================================================

var Main = (function() {
    
    var State = { templatePath: null, outputFolder: null, startArtboardIndex: 0, analysisResult: null, placementResult: null, sourceDoc: null, sourceDocName: null };
    var UI = { window: null, container: null };
    var progressText = null, progressDetail = null;
    
    function clearContainer() { while (UI.container.children.length > 0) UI.container.remove(UI.container.children[0]); }
    
    function showScreenA() {
        clearContainer();
        var title = UI.container.add("statictext", undefined, "OTOMONTAJ");
        title.alignment = ["center", "top"];
        title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        var docPanel = UI.container.add("panel", undefined, "Kaynak Dokuman");
        docPanel.alignChildren = ["fill", "top"]; docPanel.margins = 10;
        var docName = "Dokuman acilmadi";
        if (app.documents.length > 0) { State.sourceDoc = app.activeDocument; State.sourceDocName = State.sourceDoc.name; docName = State.sourceDocName + " (" + State.sourceDoc.artboards.length + " artboard)"; }
        docPanel.add("statictext", undefined, docName);
        
        var templatePanel = UI.container.add("panel", undefined, "Template (mon.ai)");
        templatePanel.alignChildren = ["fill", "top"]; templatePanel.margins = 10;
        var templateGroup = templatePanel.add("group");
        var templateText = templateGroup.add("edittext", undefined, State.templatePath || "");
        templateText.preferredSize = [220, 24]; templateText.enabled = false;
        var templateBtn = templateGroup.add("button", undefined, "Sec");
        templateBtn.preferredSize = [50, 24];
        templateBtn.onClick = function() { var f = File.openDialog("Template sec", "*.ai"); if (f) { State.templatePath = f.fsName; templateText.text = f.fsName; } };
        
        var outputPanel = UI.container.add("panel", undefined, "Output Klasoru");
        outputPanel.alignChildren = ["fill", "top"]; outputPanel.margins = 10;
        var outputGroup = outputPanel.add("group");
        var outputText = outputGroup.add("edittext", undefined, State.outputFolder || "");
        outputText.preferredSize = [220, 24]; outputText.enabled = false;
        var outputBtn = outputGroup.add("button", undefined, "Sec");
        outputBtn.preferredSize = [50, 24];
        outputBtn.onClick = function() { var f = Folder.selectDialog("Output klasoru sec"); if (f) { State.outputFolder = f.fsName; outputText.text = f.fsName; } };
        
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        var analyzeBtn = btnGroup.add("button", undefined, "ANALIZ ET");
        analyzeBtn.preferredSize = [100, 28];
        analyzeBtn.onClick = runAnalysis;
        var cancelBtn = btnGroup.add("button", undefined, "IPTAL");
        cancelBtn.preferredSize = [70, 28];
        cancelBtn.onClick = function() { UI.window.close(); };
        
        UI.window.layout.layout(true);
    }
    
    function showScreenB() {
        clearContainer();
        var analysis = State.analysisResult;
        var title = UI.container.add("statictext", undefined, "ANALIZ SONUCU");
        title.alignment = ["center", "top"]; title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        var summaryPanel = UI.container.add("panel", undefined, "Ozet");
        summaryPanel.alignChildren = ["fill", "top"]; summaryPanel.margins = 10; summaryPanel.spacing = 2;
        summaryPanel.add("statictext", undefined, "Toplam artboard: " + analysis.totalArtboards);
        summaryPanel.add("statictext", undefined, "Front: " + analysis.frontCount + " / Back: " + analysis.backCount);
        summaryPanel.add("statictext", undefined, "Varyasyon: " + analysis.variations.join(", "));
        
        var matchPanel = UI.container.add("panel", undefined, "Eslestirme");
        matchPanel.alignChildren = ["fill", "top"]; matchPanel.margins = 10; matchPanel.spacing = 2;
        matchPanel.add("statictext", undefined, "Eslesen kart: " + analysis.matchedCards.length);
        matchPanel.add("statictext", undefined, "Eksik back: " + analysis.unmatchedFronts.length);
        matchPanel.add("statictext", undefined, "Gerekli montaj: " + analysis.requiredMontageCount);
        
        var startPanel = UI.container.add("panel", undefined, "Baslangic Noktasi");
        startPanel.alignChildren = ["fill", "top"]; startPanel.margins = 10;
        var dropdown = startPanel.add("dropdownlist", undefined, []);
        dropdown.preferredSize = [270, 24];
        dropdown.add("item", "Ilk karttan basla");
        for (var i = 0; i < analysis.matchedCards.length; i++) dropdown.add("item", analysis.matchedCards[i].front.artboardName + " (" + (i+1) + ". kart)");
        dropdown.selection = 0;
        var skipInfo = startPanel.add("statictext", undefined, "");
        dropdown.onChange = function() { var idx = dropdown.selection.index; if (idx > 0) { State.startArtboardIndex = analysis.matchedCards[idx - 1].front.artboardIndex; skipInfo.text = idx + " kart atlanacak"; } else { State.startArtboardIndex = 0; skipInfo.text = ""; } };
        
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        var startBtn = btnGroup.add("button", undefined, "BASLAT");
        startBtn.preferredSize = [100, 28]; startBtn.onClick = startPlacement;
        var backBtn = btnGroup.add("button", undefined, "GERI");
        backBtn.preferredSize = [70, 28]; backBtn.onClick = showScreenA;
        UI.window.layout.layout(true);
    }
    
    function showScreenC() {
        clearContainer();
        var title = UI.container.add("statictext", undefined, "MONTAJ YAPILIYOR");
        title.alignment = ["center", "top"]; title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        var statusPanel = UI.container.add("panel", undefined, "Durum");
        statusPanel.alignChildren = ["center", "center"]; statusPanel.margins = 15; statusPanel.preferredSize = [280, 80];
        progressText = statusPanel.add("statictext", undefined, "Baslatiliyor...");
        progressText.graphics.font = ScriptUI.newFont("Arial", "Bold", 12);
        progressDetail = statusPanel.add("statictext", undefined, "");
        UI.window.layout.layout(true); UI.window.update();
    }
    
    function updateProgressText(current, total, cardName, montageIndex) {
        if (progressText && progressDetail) { progressText.text = "Isleniyor: " + current + " / " + total; progressDetail.text = cardName + " (Montaj " + montageIndex + ")"; UI.window.update(); $.sleep(50); }
    }
    function updateFillText(current, total) {
        if (progressText && progressDetail) { progressText.text = "Doldurma: " + current + " / " + total; progressDetail.text = ""; UI.window.update(); $.sleep(50); }
    }
    
    function showScreenD() {
        clearContainer();
        var result = State.placementResult;
        var title = UI.container.add("statictext", undefined, result.success ? "ISLEM TAMAMLANDI" : "ISLEM IPTAL EDILDI");
        title.alignment = ["center", "top"]; title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        var summaryPanel = UI.container.add("panel", undefined, "Ozet");
        summaryPanel.alignChildren = ["fill", "top"]; summaryPanel.margins = 10; summaryPanel.spacing = 2;
        summaryPanel.add("statictext", undefined, "Yerlestirilen kart: " + result.cardsPlaced);
        summaryPanel.add("statictext", undefined, "Montaj dosyasi: " + result.montageFilesCreated);
        summaryPanel.add("statictext", undefined, "Sure: " + result.durationSeconds + " saniye");
        var filesPanel = UI.container.add("panel", undefined, "Dosyalar");
        filesPanel.alignChildren = ["fill", "top"]; filesPanel.margins = 10;
        for (var i = 0; i < result.outputFiles.length; i++) filesPanel.add("statictext", undefined, result.outputFiles[i].fileName);
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        var folderBtn = btnGroup.add("button", undefined, "KLASOR");
        folderBtn.preferredSize = [80, 28]; folderBtn.onClick = function() { Utils.openFolder(State.outputFolder); };
        var fileBtn = btnGroup.add("button", undefined, "SON DOSYA");
        fileBtn.preferredSize = [90, 28]; fileBtn.onClick = function() { if (result.outputFiles.length > 0) Utils.openFile(result.outputFiles[result.outputFiles.length - 1].path); };
        var closeBtn = btnGroup.add("button", undefined, "KAPAT");
        closeBtn.preferredSize = [70, 28]; closeBtn.onClick = function() { UI.window.close(); };
        UI.window.layout.layout(true);
    }
    
    function showMixedVariationPopup(variations) { return confirm("Birden fazla varyasyon var:\n" + variations.join(", ") + "\n\nDevam?"); }
    function showMissingBackPopup(cardName) {
        var result = { continue_: false, skipAll: false };
        var dlg = new Window("dialog", "Eksik Back");
        dlg.add("statictext", undefined, "'" + cardName + "' back'i eksik.");
        var chk = dlg.add("checkbox", undefined, "Tumunde devam et");
        var btnGrp = dlg.add("group");
        btnGrp.add("button", undefined, "DEVAM").onClick = function() { result.continue_ = true; result.skipAll = chk.value; dlg.close(); };
        btnGrp.add("button", undefined, "DUR").onClick = function() { dlg.close(); };
        dlg.show(); return result;
    }
    function showMontageCompletePopup(montageIndex) { return confirm("Montaj " + montageIndex + " tamamlandi (18 slot).\n\nYeni montaj?"); }
    function showEmptySlotsPopup(count) {
        var result = "leave";
        var dlg = new Window("dialog", "Bos Slot");
        dlg.add("statictext", undefined, count + " bos slot kaldi.");
        var btnGrp = dlg.add("group"); btnGrp.orientation = "column";
        var b1 = btnGrp.add("button", undefined, "BOS BIRAK"); b1.preferredSize = [150, 28]; b1.onClick = function() { result = "leave"; dlg.close(); };
        var b2 = btnGrp.add("button", undefined, "RANDOM DOLDUR"); b2.preferredSize = [150, 28]; b2.onClick = function() { result = "random"; dlg.close(); };
        var b3 = btnGrp.add("button", undefined, "SON KARTLA DOLDUR"); b3.preferredSize = [150, 28]; b3.onClick = function() { result = "last_card"; dlg.close(); };
        dlg.show(); return result;
    }
    
    function runAnalysis() {
        if (!State.sourceDoc) { alert("Hata: Dokuman acilmadi!"); return; }
        if (!State.templatePath) { alert("Hata: Template secilmedi!"); return; }
        if (!Utils.fileExists(State.templatePath)) { alert("Hata: Template bulunamadi!"); return; }
        if (!State.outputFolder) { alert("Hata: Output klasoru secilmedi!"); return; }
        var templateDoc = app.open(new File(State.templatePath));
        var validation = Placer.validateTemplate(templateDoc);
        templateDoc.close(SaveOptions.DONOTSAVECHANGES);
        if (!validation.isValid) { alert("Hata: Template gecersiz!\n" + validation.errors.slice(0, 3).join("\n")); return; }
        app.activeDocument = State.sourceDoc;
        State.analysisResult = Parser.analyzeDocument(State.sourceDoc);
        if (!State.analysisResult.isValid) { alert("Hata: Analiz basarisiz.\n" + State.analysisResult.errors.join("\n")); return; }
        if (State.analysisResult.isMixedVariation && !showMixedVariationPopup(State.analysisResult.variations)) return;
        showScreenB();
    }
    
    function startPlacement() {
        showScreenC();
        var cardsToPlace = State.analysisResult.matchedCards;
        if (State.startArtboardIndex > 0) cardsToPlace = Parser.filterFromStartPoint(cardsToPlace, State.startArtboardIndex).filteredCards;
        var config = { templatePath: State.templatePath, outputFolder: State.outputFolder, sourceDoc: State.sourceDoc, sourceDocName: State.sourceDocName };
        var callbacks = {
            onProgress: function(c, t, n, m) { if (c % 6 === 0 || c === t || c === 1) updateProgressText(c, t, n, m); },
            onFillProgress: function(c, t) { if (c % 6 === 0 || c === t || c === 1) updateFillText(c, t); },
            onMontageComplete: showMontageCompletePopup,
            onMissingBack: showMissingBackPopup,
            onEmptySlots: showEmptySlotsPopup
        };
        State.placementResult = Placer.executePlacement(config, cardsToPlace, callbacks);
        showScreenD();
    }
    
    function run() {
        UI.window = new Window("dialog", "Mythos Cards - Otomontaj powered by GMX");
        UI.window.preferredSize = [320, 300];
        UI.container = UI.window.add("group");
        UI.container.orientation = "column"; UI.container.alignChildren = ["fill", "top"];
        UI.container.alignment = ["fill", "fill"]; UI.container.margins = 10; UI.container.spacing = 8;
        showScreenA();
        UI.window.show();
    }
    
    return { run: run };
})();

// ============================================================
// SCRIPT BASLAT
// ============================================================

Main.run();
