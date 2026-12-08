var shell = WScript.CreateObject("WScript.Shell");
var fso = WScript.CreateObject("Scripting.FileSystemObject");

// ==========================================
// DOWNLOAD FUNCTION
// ==========================================
function downloadFile(url, destPath) {
    try {
        var http = WScript.CreateObject("MSXML2.ServerXMLHTTP.6.0");
        http.open("GET", url, false);
        http.send();

        if (http.status === 200) {

            var stream = WScript.CreateObject("ADODB.Stream");
            stream.Open();
            stream.Type = 1; // Binary
            stream.Write(http.responseBody);
            stream.SaveToFile(destPath, 2); // Overwrite
            stream.Close();

        } else {
            throw new Error("HTTP error: " + http.status);
        }

    } catch(e) {
        throw new Error(
            "Failed download: " + url + "\n" +
            (e.description || e.message || e)
        );
    }
}


// ==========================================
// CREATE FOLDER
// ==========================================
function makeDir(path) {
    if (!fso.FolderExists(path)) {

        var result = shell.Run(
            'cmd /c mkdir "' + path + '"',
            0,
            true
        );

        if (result !== 0 && !fso.FolderExists(path)) {
            throw new Error(
                "Failed to create folder:\n" + path
            );
        }
    }
}


// ==========================================
// CHECK CURL
// ==========================================
function checkCurl() {

    var result = shell.Run(
        'cmd /c where curl.exe >nul 2>&1',
        0,
        true
    );

    return result === 0;
}


// ==========================================
// CHECK PYTHON
// ==========================================
function checkPython() {

    var result = shell.Run(
        'cmd /c python.exe --version >nul 2>&1',
        0,
        true
    );

    return result === 0;
}


// ==========================================
// CHECK PYTHON LIBRARY
// ==========================================
function checkPythonLibrary(importName) {

    var result = shell.Run(
        'python.exe -c "import ' + importName + '"',
        0,
        true
    );

    return result === 0;
}


// ==========================================
// AMIBROKER DATABASE, FOLDERS, FORMATS
// ==========================================

function prepareAmiBroker(root, bitness, status) {

    var dbDir = root + "\\Databases";
    var formulasDir = root + "\\Formulas\\Custom";
    var formatsDir = root + "\\Formats";

    var estDatabase = dbDir + "\\EST";
    var estDatabaseSkipped = false;

    // ==========================================
    // CREATE AMIBROKER FOLDERS
    // ==========================================

    makeDir(dbDir);
    makeDir(formulasDir);
    makeDir(formatsDir);

    // ==========================================
    // EST DATABASE
    // ==========================================

    if (fso.FolderExists(estDatabase)) {

        estDatabaseSkipped = true;

        status.push(
            "EST database exists (" + bitness + "), download skipped."
        );

    } else {

        var zipUrl =
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/EST%20DB.zip";

        var zipFile = dbDir + "\\EST_DB.zip";

        downloadFile(zipUrl, zipFile);

        if (!fso.FileExists(zipFile)) {
            throw new Error(
                "EST database ZIP not found (" + bitness + ")."
            );
        }

        var extractResult = shell.Run(
            'powershell -Command "Expand-Archive -LiteralPath \'' +
            zipFile +
            '\' -DestinationPath \'' +
            dbDir +
            '\' -Force"',
            0,
            true
        );

        if (extractResult !== 0) {
            throw new Error(
                "EST database extraction failed (" +
                bitness + "). Exit code: " + extractResult
            );
        }

        if (fso.FileExists(zipFile)) {
            fso.DeleteFile(zipFile, true);
        }

        if (!fso.FolderExists(estDatabase)) {
            throw new Error(
                "EST database folder not found after extraction (" +
                bitness + ")."
            );
        }
    }

    // ==========================================
    // AMIBROKER FORMATS
    // ==========================================

    var files = [

        [
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/Formats/import.types",
            formatsDir + "\\import.types"
        ],

        [
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/Formats/Candle.format",
            formatsDir + "\\Candle.format"
        ],

        [
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/Formats/Tick.format",
            formatsDir + "\\Tick.format"
        ],

        [
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/Formats/EOD.format",
            formatsDir + "\\EOD.format"
        ],

        [
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Amibroker/Formats/MasterInfo.format",
            formatsDir + "\\MasterInfo.format"
        ]

    ];

    for (var i = 0; i < files.length; i++) {

        downloadFile(files[i][0], files[i][1]);

    }

    // ==========================================
    // DESKTOP SHORTCUT
    // ==========================================

    var shortcutName =
        bitness === "64-bit" ? "EST64.lnk" : "EST.lnk";

    var desktop =
        shell.ExpandEnvironmentStrings("%USERPROFILE%") +
        "\\Desktop\\" + shortcutName;

    var shortcut = shell.CreateShortcut(desktop);

    shortcut.TargetPath = root + "\\Broker.exe";

    shortcut.Arguments =
        '/database "' + estDatabase + '"';

    shortcut.WorkingDirectory = root;

    shortcut.Save();
}


// ==========================================
// AMIBROKER DATABASE, FOLDERS, FORMATS
// ==========================================
function SetupAmiBroker() {

    var status = [];
    var installed = [];

    // ==========================================
    // DETECT AMIBROKER INSTALLATIONS
    // ==========================================

    var path64 = "C:\\Program Files\\AmiBroker";
    var path32 = "C:\\Program Files (x86)\\AmiBroker";

    if (fso.FileExists(path64 + "\\Broker.exe")) {
        installed.push({
            root: path64,
            bitness: "64-bit"
        });
    }

    if (fso.FileExists(path32 + "\\Broker.exe")) {
        installed.push({
            root: path32,
            bitness: "32-bit"
        });
    }

    if (installed.length === 0) {
        throw new Error(
            "AmiBroker installation not found.\n\n" +
            "Neither 64-bit nor 32-bit AmiBroker was detected."
        );
    }

    // ==========================================
    // CREATE API FOLDERS
    // ==========================================

    var apiFolders = [
        "C:\\API",
        "C:\\API\\Scripts",
        "C:\\API\\HistoricalData",
        "C:\\API\\Files"
    ];

    for (var i = 0; i < apiFolders.length; i++) {
        makeDir(apiFolders[i]);
    }

    // ==========================================
    // SETUP DETECTED AMIBROKER VERSIONS
    // ==========================================

    for (var j = 0; j < installed.length; j++) {

        prepareAmiBroker(
            installed[j].root,
            installed[j].bitness,
            status
        );

    }

    // ==========================================
    // SYSTEM CHECKS
    // ==========================================

    // cURL
    if (!checkCurl()) {
        status.push("cURL not found.");
    }

    // Python and libraries
    if (!checkPython()) {

        status.push("Python not available.");

    } else {

        var libraries = [

            ["requests", "requests"],
            ["pyotp", "pyotp"],
            ["websocket-client", "websocket"],
            ["aiohttp", "aiohttp"],
            ["pandas", "pandas"],
            ["pywin32", "win32api"],
            ["nest-asyncio", "nest_asyncio"],
            ["PyJWT", "jwt"],
            ["selenium", "selenium"],
            ["webdriver-manager", "webdriver_manager"],
            ["protobuf", "google.protobuf"],
            ["playwright", "playwright"]

        ];

        for (var k = 0; k < libraries.length; k++) {

            if (!checkPythonLibrary(libraries[k][1])) {

                status.push(
                    libraries[k][0] + " not available."
                );

            }
        }
    }

    // ImDisk
    var ramdiskUI =
        "C:\\Program Files\\ImDisk\\RamDiskUI.exe";

    if (!fso.FileExists(ramdiskUI)) {
        status.push("RamDisk not available.");
    }

    // R Drive
    if (!fso.FolderExists("R:\\")) {
        status.push("R Drive not available.");
    }

    // ==========================================
    // COMPLETE MESSAGE
    // ==========================================

    var installedNames = [];

    for (var m = 0; m < installed.length; m++) {
        installedNames.push(installed[m].bitness);
    }

    var message =
        "AMIBROKER PREPARATION COMPLETED SUCCESSFULLY\n\n" +
        "Installed AmiBroker: " + installedNames.join(" & ");

    if (status.length > 0) {
        message += "\n\n" + status.join("\n");
    }

    WScript.Echo(message);
}


// ==========================================
// MAIN
// ==========================================
try {

    SetupAmiBroker();

}
catch (err) {

    WScript.Echo(
        "AmiBroker preparation failed:\n\n" +
        (err.description || err.message || err)
    );

}


// ==========================================
// MAIN
// ==========================================
try {

    SetupAmiBroker();

}
catch (err) {

    WScript.Echo(
        "AmiBroker preparation failed:\n\n" +
        (err.description || err.message || err)
    );

}