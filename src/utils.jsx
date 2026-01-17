/**
 * UTILS.JSX
 * Illustrator Card Montage Automation Script
 * 
 * Yardımcı fonksiyonlar, dosya işlemleri ve log sistemi
 * 
 * @version 1.0.0
 * @date 2026-01-17
 */

// ============================================================
// UTILS NAMESPACE
// ============================================================

var Utils = (function() {
    
    // --------------------------------------------------------
    // M2-01: TEMEL YARDIMCI FONKSİYONLAR
    // --------------------------------------------------------
    
    /**
     * Sayının başına sıfır ekler
     * padZero(5, 2) → "05"
     * padZero(5, 3) → "005"
     * padZero(123, 2) → "123" (zaten yeterli)
     */
    function padZero(num, length) {
        var str = String(num);
        while (str.length < length) {
            str = "0" + str;
        }
        return str;
    }
    
    /**
     * Şu anki tarih ve saati döndürür
     * Format: "20260117_143052" (YYYYMMDD_HHMMSS)
     */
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
    
    /**
     * Date objesini ISO 8601 formatına çevirir
     * ExtendScript'te toISOString() yok, bu yüzden manuel yapıyoruz
     * Format: "2026-01-17T14:30:52"
     */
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
    
    /**
     * Metnin başındaki ve sonundaki boşlukları siler
     * trim("  test  ") → "test"
     */
    function trim(str) {
        if (str == null) return "";
        return String(str).replace(/^\s+|\s+$/g, "");
    }
    
    /**
     * Dizide belirli bir değer var mı kontrol eder
     * contains([1,2,3], 2) → true
     * contains([1,2,3], 5) → false
     */
    function contains(arr, value) {
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] === value) return true;
        }
        return false;
    }
    
    /**
     * Dizideki benzersiz değerleri döndürür
     * unique([1,2,2,3,3,3]) → [1,2,3]
     */
    function unique(arr) {
        var result = [];
        for (var i = 0; i < arr.length; i++) {
            if (!contains(result, arr[i])) {
                result.push(arr[i]);
            }
        }
        return result;
    }
    
    // --------------------------------------------------------
    // M2-02: DOSYA İŞLEMLERİ
    // --------------------------------------------------------
    
    /**
     * Dosya kopyalar
     * copyFile("/path/to/source.ai", "/path/to/dest.ai")
     * Başarılıysa true, değilse false döner
     */
    function copyFile(sourcePath, destPath) {
        try {
            var sourceFile = new File(sourcePath);
            if (!sourceFile.exists) {
                return false;
            }
            var destFile = new File(destPath);
            return sourceFile.copy(destFile);
        } catch (e) {
            return false;
        }
    }
    
    /**
     * Klasör yoksa oluşturur
     * ensureFolder("/path/to/folder")
     * Başarılıysa true döner
     */
    function ensureFolder(folderPath) {
        try {
            var folder = new Folder(folderPath);
            if (!folder.exists) {
                return folder.create();
            }
            return true;
        } catch (e) {
            return false;
        }
    }
    
    /**
     * Dosya var mı kontrol eder
     * fileExists("/path/to/file.ai") → true/false
     */
    function fileExists(path) {
        var file = new File(path);
        return file.exists;
    }
    
    /**
     * Klasör var mı kontrol eder
     * folderExists("/path/to/folder") → true/false
     */
    function folderExists(path) {
        var folder = new Folder(path);
        return folder.exists;
    }
    
    /**
     * Dosya adını uzantısız döndürür
     * getFileNameWithoutExtension("/path/to/file.pdf") → "file"
     */
    function getFileNameWithoutExtension(path) {
        var file = new File(path);
        var name = file.name;
        var dotIndex = name.lastIndexOf(".");
        if (dotIndex > 0) {
            return name.substring(0, dotIndex);
        }
        return name;
    }
    
    /**
     * Dosyanın bulunduğu klasör yolunu döndürür
     * getParentFolder("/path/to/file.pdf") → "/path/to"
     */
    function getParentFolder(path) {
        var file = new File(path);
        return file.parent.fsName;
    }
    
    // --------------------------------------------------------
    // M2-03: JSON POLYFİLL
    // --------------------------------------------------------
    
    /**
     * JSON desteği olmayan eski Illustrator versiyonları için
     * JSON.stringify ve JSON.parse polyfill'i
     */
    function setupJSON() {
        // Zaten varsa dokunma
        if (typeof JSON !== "undefined") return;
        
        JSON = {};
        
        JSON.stringify = function(obj, replacer, space) {
            var type = typeof obj;
            
            if (obj === null) {
                return "null";
            }
            
            if (type === "undefined") {
                return undefined;
            }
            
            if (type === "number" || type === "boolean") {
                return String(obj);
            }
            
            if (type === "string") {
                return '"' + obj.replace(/\\/g, '\\\\')
                               .replace(/"/g, '\\"')
                               .replace(/\n/g, '\\n')
                               .replace(/\r/g, '\\r')
                               .replace(/\t/g, '\\t') + '"';
            }
            
            // Array
            if (obj instanceof Array) {
                var arrResult = [];
                for (var i = 0; i < obj.length; i++) {
                    arrResult.push(JSON.stringify(obj[i], replacer, space));
                }
                return "[" + arrResult.join(",") + "]";
            }
            
            // Object
            if (type === "object") {
                var objResult = [];
                for (var key in obj) {
                    if (obj.hasOwnProperty(key)) {
                        var val = JSON.stringify(obj[key], replacer, space);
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
            // Basit ve güvenli parse - eval kullanıyor
            // (Sadece güvenilir kaynaklardan gelen JSON için)
            try {
                return eval("(" + str + ")");
            } catch (e) {
                throw new Error("JSON parse error: " + e.message);
            }
        };
    }
    
    // JSON'u hemen kur
    setupJSON();
    
    // --------------------------------------------------------
    // M2-04: LOG SİSTEMİ
    // --------------------------------------------------------
    
    /**
     * Boş log objesi oluşturur
     * SPEC'teki şemaya uygun
     */
    function createLogObject() {
        return {
            timestamp: "",
            version: "1.0.0",
            
            source: {
                fileName: "",
                totalArtboards: 0,
                frontCount: 0,
                backCount: 0
            },
            
            config: {
                templatePath: "",
                outputFolder: "",
                startIndex: 0
            },
            
            analysis: {
                variations: [],
                isMixedVariation: false,
                unmatchedFronts: [],
                unmatchedBacks: [],
                invalidArtboards: []
            },
            
            execution: {
                startTime: "",
                endTime: "",
                durationSeconds: 0,
                status: "", // "completed", "cancelled", "error"
                cardsPlaced: 0,
                montageFilesCreated: 0,
                warnings: [],
                errors: []
            },
            
            output: {
                files: []
            },
            
            fillMode: {
                used: false,
                mode: null,
                details: null
            }
        };
    }
    
    /**
     * Log'a uyarı ekler
     * addWarning(log, "missing_back", "Back bulunamadı", "A_F_S_10")
     */
    function addWarning(log, type, message, cardName) {
        log.execution.warnings.push({
            type: type,
            message: message,
            cardName: cardName || ""
        });
    }
    
    /**
     * Log'a hata ekler
     * addError(log, "file_error", "Dosya kaydedilemedi")
     */
    function addError(log, type, message) {
        log.execution.errors.push({
            type: type,
            message: message,
            stack: null
        });
    }
    
    /**
     * Log'u dosyaya kaydeder
     * Klasör yapısı: outputFolder/logs/montage_log_TIMESTAMP.json
     */
    function saveLog(logData, outputFolder) {
        try {
            // logs klasörünü oluştur
            var logsFolder = outputFolder + "/logs";
            ensureFolder(logsFolder);
            
            // Dosya adını oluştur
            var timestamp = getTimestamp();
            var fileName = "montage_log_" + timestamp + ".json";
            var logFile = new File(logsFolder + "/" + fileName);
            
            // JSON'a çevir ve kaydet
            var jsonString = JSON.stringify(logData, null, 2);
            
            logFile.encoding = "UTF-8";
            logFile.open("w");
            logFile.write(jsonString);
            logFile.close();
            
            return logFile.fsName;
        } catch (e) {
            return null;
        }
    }
    
    // --------------------------------------------------------
    // M2-05: KLASÖR AÇMA
    // --------------------------------------------------------
    
    /**
     * Klasörü sistem dosya yöneticisinde açar
     * Windows: Explorer
     * macOS: Finder
     */
    function openFolder(folderPath) {
        try {
            var folder = new Folder(folderPath);
            if (folder.exists) {
                folder.execute();
                return true;
            }
            return false;
        } catch (e) {
            return false;
        }
    }
    
    /**
     * Dosyayı varsayılan uygulamayla açar
     */
    function openFile(filePath) {
        try {
            var file = new File(filePath);
            if (file.exists) {
                file.execute();
                return true;
            }
            return false;
        } catch (e) {
            return false;
        }
    }
    
    // --------------------------------------------------------
    // PUBLIC API
    // --------------------------------------------------------
    
    return {
        // M2-01: Temel yardımcı fonksiyonlar
        padZero: padZero,
        getTimestamp: getTimestamp,
        dateToISO: dateToISO,
        trim: trim,
        contains: contains,
        unique: unique,
        
        // M2-02: Dosya işlemleri
        copyFile: copyFile,
        ensureFolder: ensureFolder,
        fileExists: fileExists,
        folderExists: folderExists,
        getFileNameWithoutExtension: getFileNameWithoutExtension,
        getParentFolder: getParentFolder,
        
        // M2-04: Log sistemi
        createLogObject: createLogObject,
        addWarning: addWarning,
        addError: addError,
        saveLog: saveLog,
        
        // M2-05: Klasör/Dosya açma
        openFolder: openFolder,
        openFile: openFile
    };
    
})();
