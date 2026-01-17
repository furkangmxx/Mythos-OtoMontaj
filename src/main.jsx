/**
 * MAIN.JSX
 * Illustrator Card Montage Automation Script
 * 
 * Ana giris noktasi ve UI Panel
 * 
 * @version 1.1.0
 * @date 2026-01-17
 */

// ============================================================
// MODUL YUKLEMELERI
// ============================================================

#include "utils.jsx"
#include "parser.jsx"
#include "placer.jsx"

// ============================================================
// MAIN NAMESPACE
// ============================================================

var Main = (function() {
    
    // --------------------------------------------------------
    // STATE
    // --------------------------------------------------------
    
    var State = {
        templatePath: null,
        outputFolder: null,
        startArtboardIndex: 0,
        analysisResult: null,
        placementResult: null,
        sourceDoc: null,
        sourceDocName: null
    };
    
    // --------------------------------------------------------
    // UI REFERENCES
    // --------------------------------------------------------
    
    var UI = {
        window: null,
        container: null
    };
    
    // --------------------------------------------------------
    // EKRAN A - KONFIGURASYON
    // --------------------------------------------------------
    
    function showScreenA() {
        clearContainer();
        
        // Baslik
        var title = UI.container.add("statictext", undefined, "KART MONTAJ");
        title.alignment = ["center", "top"];
        title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        // Dokuman bilgisi
        var docPanel = UI.container.add("panel", undefined, "Kaynak Dokuman");
        docPanel.alignChildren = ["fill", "top"];
        docPanel.margins = 10;
        
        var docName = "Dokuman acilmadi";
        if (app.documents.length > 0) {
            State.sourceDoc = app.activeDocument;
            State.sourceDocName = State.sourceDoc.name;
            docName = State.sourceDocName + " (" + State.sourceDoc.artboards.length + " artboard)";
        }
        docPanel.add("statictext", undefined, docName);
        
        // Template secimi
        var templatePanel = UI.container.add("panel", undefined, "Template (mon.ai)");
        templatePanel.alignChildren = ["fill", "top"];
        templatePanel.margins = 10;
        
        var templateGroup = templatePanel.add("group");
        var templateText = templateGroup.add("edittext", undefined, State.templatePath || "");
        templateText.preferredSize = [220, 24];
        templateText.enabled = false;
        
        var templateBtn = templateGroup.add("button", undefined, "Sec");
        templateBtn.preferredSize = [50, 24];
        templateBtn.onClick = function() {
            var f = File.openDialog("Template sec", "*.ai");
            if (f) {
                State.templatePath = f.fsName;
                templateText.text = f.fsName;
            }
        };
        
        // Output klasoru
        var outputPanel = UI.container.add("panel", undefined, "Output Klasoru");
        outputPanel.alignChildren = ["fill", "top"];
        outputPanel.margins = 10;
        
        var outputGroup = outputPanel.add("group");
        var outputText = outputGroup.add("edittext", undefined, State.outputFolder || "");
        outputText.preferredSize = [220, 24];
        outputText.enabled = false;
        
        var outputBtn = outputGroup.add("button", undefined, "Sec");
        outputBtn.preferredSize = [50, 24];
        outputBtn.onClick = function() {
            var f = Folder.selectDialog("Output klasoru sec");
            if (f) {
                State.outputFolder = f.fsName;
                outputText.text = f.fsName;
            }
        };
        
        // Butonlar
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        
        var analyzeBtn = btnGroup.add("button", undefined, "ANALIZ ET");
        analyzeBtn.preferredSize = [100, 28];
        analyzeBtn.onClick = function() {
            runAnalysis();
        };
        
        var cancelBtn = btnGroup.add("button", undefined, "IPTAL");
        cancelBtn.preferredSize = [70, 28];
        cancelBtn.onClick = function() {
            UI.window.close();
        };
        
        UI.window.layout.layout(true);
    }
    
    // --------------------------------------------------------
    // EKRAN B - ANALIZ SONUCU
    // --------------------------------------------------------
    
    function showScreenB() {
        clearContainer();
        
        var analysis = State.analysisResult;
        
        // Baslik
        var title = UI.container.add("statictext", undefined, "ANALIZ SONUCU");
        title.alignment = ["center", "top"];
        title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        // Ozet
        var summaryPanel = UI.container.add("panel", undefined, "Ozet");
        summaryPanel.alignChildren = ["fill", "top"];
        summaryPanel.margins = 10;
        summaryPanel.spacing = 2;
        
        summaryPanel.add("statictext", undefined, "Toplam artboard: " + analysis.totalArtboards);
        summaryPanel.add("statictext", undefined, "Front: " + analysis.frontCount + " / Back: " + analysis.backCount);
        summaryPanel.add("statictext", undefined, "Varyasyon: " + analysis.variations.join(", "));
        
        // Eslestirme
        var matchPanel = UI.container.add("panel", undefined, "Eslestirme");
        matchPanel.alignChildren = ["fill", "top"];
        matchPanel.margins = 10;
        matchPanel.spacing = 2;
        
        matchPanel.add("statictext", undefined, "Eslesen kart: " + analysis.matchedCards.length);
        matchPanel.add("statictext", undefined, "Eksik back: " + analysis.unmatchedFronts.length);
        matchPanel.add("statictext", undefined, "Gerekli montaj: " + analysis.requiredMontageCount);
        
        // Baslangic noktasi
        var startPanel = UI.container.add("panel", undefined, "Baslangic Noktasi");
        startPanel.alignChildren = ["fill", "top"];
        startPanel.margins = 10;
        
        var dropdown = startPanel.add("dropdownlist", undefined, []);
        dropdown.preferredSize = [270, 24];
        
        // Dropdown doldur
        dropdown.add("item", "Ilk karttan basla");
        for (var i = 0; i < analysis.matchedCards.length; i++) {
            var card = analysis.matchedCards[i];
            dropdown.add("item", card.front.artboardName + " (" + (i+1) + ". kart)");
        }
        dropdown.selection = 0;
        
        var skipInfo = startPanel.add("statictext", undefined, "");
        
        dropdown.onChange = function() {
            var idx = dropdown.selection.index;
            if (idx > 0) {
                State.startArtboardIndex = analysis.matchedCards[idx - 1].front.artboardIndex;
                skipInfo.text = (idx) + " kart atlanacak";
            } else {
                State.startArtboardIndex = 0;
                skipInfo.text = "";
            }
        };
        
        // Butonlar
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        
        var startBtn = btnGroup.add("button", undefined, "BASLAT");
        startBtn.preferredSize = [100, 28];
        startBtn.onClick = function() {
            startPlacement();
        };
        
        var backBtn = btnGroup.add("button", undefined, "GERI");
        backBtn.preferredSize = [70, 28];
        backBtn.onClick = function() {
            showScreenA();
        };
        
        UI.window.layout.layout(true);
    }
    
    // --------------------------------------------------------
    // EKRAN C - ISLENIYOR
    // --------------------------------------------------------
    
    var progressText = null;
    var progressDetail = null;
    
    function showScreenC() {
        clearContainer();
        
        // Baslik
        var title = UI.container.add("statictext", undefined, "MONTAJ YAPILIYOR");
        title.alignment = ["center", "top"];
        title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        // Durum paneli
        var statusPanel = UI.container.add("panel", undefined, "Durum");
        statusPanel.alignChildren = ["center", "center"];
        statusPanel.margins = 15;
        statusPanel.preferredSize = [280, 80];
        
        progressText = statusPanel.add("statictext", undefined, "Baslatiliyor...");
        progressText.graphics.font = ScriptUI.newFont("Arial", "Bold", 12);
        
        progressDetail = statusPanel.add("statictext", undefined, "");
        
        UI.window.layout.layout(true);
        UI.window.update();
    }
    
    function updateProgressText(current, total, cardName, montageIndex) {
        if (progressText && progressDetail) {
            progressText.text = "Isleniyor: " + current + " / " + total;
            progressDetail.text = cardName + " (Montaj " + montageIndex + ")";
            UI.window.update();
            $.sleep(50);
        }
    }
    
    function updateFillText(current, total) {
        if (progressText && progressDetail) {
            progressText.text = "Doldurma: " + current + " / " + total;
            progressDetail.text = "";
            UI.window.update();
            $.sleep(50);
        }
    }
    
    // --------------------------------------------------------
    // EKRAN D - TAMAMLANDI
    // --------------------------------------------------------
    
    function showScreenD() {
        clearContainer();
        
        var result = State.placementResult;
        
        // Baslik
        var titleText = result.success ? "ISLEM TAMAMLANDI" : "ISLEM IPTAL EDILDI";
        var title = UI.container.add("statictext", undefined, titleText);
        title.alignment = ["center", "top"];
        title.graphics.font = ScriptUI.newFont("Arial", "Bold", 14);
        
        // Ozet
        var summaryPanel = UI.container.add("panel", undefined, "Ozet");
        summaryPanel.alignChildren = ["fill", "top"];
        summaryPanel.margins = 10;
        summaryPanel.spacing = 2;
        
        summaryPanel.add("statictext", undefined, "Yerlestirilen kart: " + result.cardsPlaced);
        summaryPanel.add("statictext", undefined, "Montaj dosyasi: " + result.montageFilesCreated);
        summaryPanel.add("statictext", undefined, "Sure: " + result.durationSeconds + " saniye");
        
        // Dosyalar
        var filesPanel = UI.container.add("panel", undefined, "Dosyalar");
        filesPanel.alignChildren = ["fill", "top"];
        filesPanel.margins = 10;
        
        for (var i = 0; i < result.outputFiles.length; i++) {
            var f = result.outputFiles[i];
            filesPanel.add("statictext", undefined, f.fileName);
        }
        
        // Butonlar
        var btnGroup = UI.container.add("group");
        btnGroup.alignment = ["center", "top"];
        
        var folderBtn = btnGroup.add("button", undefined, "KLASOR");
        folderBtn.preferredSize = [80, 28];
        folderBtn.onClick = function() {
            Utils.openFolder(State.outputFolder);
        };
        
        var fileBtn = btnGroup.add("button", undefined, "SON DOSYA");
        fileBtn.preferredSize = [90, 28];
        fileBtn.onClick = function() {
            if (result.outputFiles.length > 0) {
                Utils.openFile(result.outputFiles[result.outputFiles.length - 1].path);
            }
        };
        
        var closeBtn = btnGroup.add("button", undefined, "KAPAT");
        closeBtn.preferredSize = [70, 28];
        closeBtn.onClick = function() {
            UI.window.close();
        };
        
        UI.window.layout.layout(true);
    }
    
    // --------------------------------------------------------
    // POPUP DIALOGLARI
    // --------------------------------------------------------
    
    function showMixedVariationPopup(variations) {
        return confirm("Dosyada birden fazla varyasyon var:\n" + variations.join(", ") + "\n\nDevam edilsin mi?");
    }
    
    function showMissingBackPopup(cardName) {
        var result = { continue_: false, skipAll: false };
        
        var dlg = new Window("dialog", "Eksik Back");
        dlg.add("statictext", undefined, "'" + cardName + "' kartinin back'i eksik.");
        
        var chk = dlg.add("checkbox", undefined, "Tumunde devam et");
        
        var btnGrp = dlg.add("group");
        var contBtn = btnGrp.add("button", undefined, "DEVAM");
        var stopBtn = btnGrp.add("button", undefined, "DUR");
        
        contBtn.onClick = function() {
            result.continue_ = true;
            result.skipAll = chk.value;
            dlg.close();
        };
        stopBtn.onClick = function() {
            result.continue_ = false;
            dlg.close();
        };
        
        dlg.show();
        return result;
    }
    
    function showMontageCompletePopup(montageIndex) {
        return confirm("Montaj " + montageIndex + " tamamlandi (18 slot).\n\nYeni montaj dosyasi olusturulsun mu?");
    }
    
    function showEmptySlotsPopup(count) {
        var result = "leave";
        
        var dlg = new Window("dialog", "Bos Slot");
        dlg.add("statictext", undefined, count + " bos slot kaldi. Ne yapmak istersiniz?");
        
        var btnGrp = dlg.add("group");
        btnGrp.orientation = "column";
        
        var leaveBtn = btnGrp.add("button", undefined, "BOS BIRAK");
        leaveBtn.preferredSize = [150, 28];
        leaveBtn.onClick = function() { result = "leave"; dlg.close(); };
        
        var randomBtn = btnGrp.add("button", undefined, "RANDOM DOLDUR");
        randomBtn.preferredSize = [150, 28];
        randomBtn.onClick = function() { result = "random"; dlg.close(); };
        
        var lastBtn = btnGrp.add("button", undefined, "SON KARTLA DOLDUR");
        lastBtn.preferredSize = [150, 28];
        lastBtn.onClick = function() { result = "last_card"; dlg.close(); };
        
        dlg.show();
        return result;
    }
    
    // --------------------------------------------------------
    // YARDIMCI FONKSIYONLAR
    // --------------------------------------------------------
    
    function clearContainer() {
        // Tum child'lari kaldir
        while (UI.container.children.length > 0) {
            UI.container.remove(UI.container.children[0]);
        }
    }
    
    // --------------------------------------------------------
    // IS MANTIGI
    // --------------------------------------------------------
    
    function runAnalysis() {
        // Validasyonlar
        if (!State.sourceDoc) {
            alert("Hata: Lutfen once bir dokuman acin!");
            return;
        }
        
        if (!State.templatePath) {
            alert("Hata: Lutfen template dosyasini secin!");
            return;
        }
        
        if (!Utils.fileExists(State.templatePath)) {
            alert("Hata: Template dosyasi bulunamadi!");
            return;
        }
        
        if (!State.outputFolder) {
            alert("Hata: Lutfen output klasorunu secin!");
            return;
        }
        
        // Template dogrula
        var templateDoc = app.open(new File(State.templatePath));
        var validation = Placer.validateTemplate(templateDoc);
        templateDoc.close(SaveOptions.DONOTSAVECHANGES);
        
        if (!validation.isValid) {
            alert("Hata: Template gecersiz!\n\n" + validation.errors.slice(0, 3).join("\n"));
            return;
        }
        
        // Kaynak dokumani analiz et
        app.activeDocument = State.sourceDoc;
        State.analysisResult = Parser.analyzeDocument(State.sourceDoc);
        
        if (!State.analysisResult.isValid) {
            alert("Hata: Dokuman analizi basarisiz.\n\n" + State.analysisResult.errors.join("\n"));
            return;
        }
        
        // Karisik varyasyon uyarisi
        if (State.analysisResult.isMixedVariation) {
            if (!showMixedVariationPopup(State.analysisResult.variations)) {
                return;
            }
        }
        
        // Ekran B'ye gec
        showScreenB();
    }
    
    function startPlacement() {
        // Ekran C'ye gec
        showScreenC();
        
        // Baslangic noktasi filtresi
        var cardsToPlace = State.analysisResult.matchedCards;
        if (State.startArtboardIndex > 0) {
            var filterResult = Parser.filterFromStartPoint(cardsToPlace, State.startArtboardIndex);
            cardsToPlace = filterResult.filteredCards;
        }
        
        // Config
        var config = {
            templatePath: State.templatePath,
            outputFolder: State.outputFolder,
            sourceDoc: State.sourceDoc,
            sourceDocName: State.sourceDocName
        };
        
        // Callbacks
        var callbacks = {
            onProgress: function(current, total, cardName, montageIndex) {
                if (current % 6 === 0 || current === total || current === 1) {
                    updateProgressText(current, total, cardName, montageIndex);
                }
            },
            
            onFillProgress: function(current, total, cardName) {
                if (current % 6 === 0 || current === total || current === 1) {
                    updateFillText(current, total);
                }
            },
            
            onMontageComplete: function(montageIndex) {
                return showMontageCompletePopup(montageIndex);
            },
            
            onMissingBack: function(cardName) {
                return showMissingBackPopup(cardName);
            },
            
            onEmptySlots: function(count) {
                return showEmptySlotsPopup(count);
            }
        };
        
        // Yerlestirmeyi calistir
        State.placementResult = Placer.executePlacement(config, cardsToPlace, callbacks);
        
        // Ekran D'ye gec
        showScreenD();
    }
    
    // --------------------------------------------------------
    // ANA FONKSIYON
    // --------------------------------------------------------
    
    function run() {
        // Pencere olustur - SABIT BOYUT
        UI.window = new Window("dialog", "Kart Montaj v1.1");
        UI.window.preferredSize = [320, 300];
        
        // Tek container
        UI.container = UI.window.add("group");
        UI.container.orientation = "column";
        UI.container.alignChildren = ["fill", "top"];
        UI.container.alignment = ["fill", "fill"];
        UI.container.margins = 10;
        UI.container.spacing = 8;
        
        // Ilk ekrani goster
        showScreenA();
        
        // Pencereyi goster
        UI.window.show();
    }
    
    // --------------------------------------------------------
    // PUBLIC API
    // --------------------------------------------------------
    
    return {
        run: run
    };
    
})();

// ============================================================
// SCRIPT BASLAT
// ============================================================

Main.run();
