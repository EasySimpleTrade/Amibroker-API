
var shell = WScript.CreateObject("WScript.Shell");
var fso = WScript.CreateObject("Scripting.FileSystemObject");

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

var API_DIR = "C:\\API";
var SCRIPTS_DIR = API_DIR + "\\Scripts";
var FILES_DIR = API_DIR + "\\Files";

var Upstox_URL =
    "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Upstox/";

// --------------------------------------------------
// CREATE DIRECTORY
// --------------------------------------------------

function makeDir(path) {

    if (!fso.FolderExists(path)) {

        var result = shell.Run(
            'cmd /c mkdir "' + path + '"',
            0,
            true
        );

        if (result !== 0 && !fso.FolderExists(path)) {
            throw new Error("Failed to create folder:\n" + path);
        }
    }
}

// --------------------------------------------------
// DOWNLOAD FILE
// --------------------------------------------------

function downloadFile(url, destPath) {

    try {

        var http = WScript.CreateObject("MSXML2.ServerXMLHTTP.6.0");

        http.open("GET", url, false);
        http.send();

        if (http.status === 200) {

            var stream = WScript.CreateObject("ADODB.Stream");

            stream.Open();
            stream.Type = 1;
            stream.Write(http.responseBody);
            stream.SaveToFile(destPath, 2);
            stream.Close();

        } else {

            throw new Error("HTTP error: " + http.status);
        }

    } catch (e) {

        throw new Error(
            "Failed to download:\n" + url + "\n\n" +
            (e.description || e.message || e)
        );
    }
}

// --------------------------------------------------
// DETECT AMIBROKER INSTALLATIONS
// --------------------------------------------------

function detectAmiBroker() {

    var installations = [];

    var path64 = "C:\\Program Files\\AmiBroker";
    var path32 = "C:\\Program Files (x86)\\AmiBroker";

    if (fso.FileExists(path64 + "\\Broker.exe")) {

        installations.push({
            root: path64,
            bitness: "64-bit"
        });
    }

    if (fso.FileExists(path32 + "\\Broker.exe")) {

        installations.push({
            root: path32,
            bitness: "32-bit"
        });
    }

    return installations;
}

// --------------------------------------------------
// DOWNLOAD PYTHON SCRIPTS
// --------------------------------------------------

function downloadPythonFiles() {

    makeDir(SCRIPTS_DIR);

    var files = [
        "Upstox Backfill.py",
        "Upstox Candle Feed.py",
        "Upstox IntraData.py",
        "Upstox HistData.py",
        "Upstox Limits 1.py",
        "Upstox Login 1.py"
    ];

    for (var i = 0; i < files.length; i++) {

        var url = Upstox_URL +
            encodeURIComponent(files[i]);

        var destination = SCRIPTS_DIR + "\\" + files[i];

        downloadFile(url, destination);
    }
}

// --------------------------------------------------
// DOWNLOAD AFL FILES
// --------------------------------------------------

function downloadAFLFiles(amiBrokerRoot) {

    var formulasDir = amiBrokerRoot + "\\Formulas\\Custom";

    makeDir(formulasDir);

    var files = [
        "Upstox Dashboard.afl"
    ];

    for (var i = 0; i < files.length; i++) {

        var url = Upstox_URL +
            encodeURIComponent(files[i]);

        var destination = formulasDir + "\\" + files[i];

        downloadFile(url, destination);
    }
}

// --------------------------------------------------
// DOWNLOAD INPUT CSV IF MISSING
// --------------------------------------------------

function downloadInputsFile() {

    makeDir(FILES_DIR);

    var filePath = FILES_DIR + "\\UpstoxInputs 1.csv";

    if (!fso.FileExists(filePath)) {

        downloadFile(
            Upstox_URL + "UpstoxInputs%201.csv",
            filePath
        );
    }
}

// --------------------------------------------------
// MAIN SETUP
// --------------------------------------------------

function SetupUpstox() {

    var installations = detectAmiBroker();

    if (installations.length === 0) {

        throw new Error(
            "AmiBroker installation not found.\n\n" +
            "Checked locations:\n" +
            "C:\\Program Files\\AmiBroker\n" +
            "C:\\Program Files (x86)\\AmiBroker"
        );
    }

    // Common Python scripts
    downloadPythonFiles();

    // AFL files for each installed AmiBroker version
    for (var i = 0; i < installations.length; i++) {

        downloadAFLFiles(installations[i].root);
    }

    // Inputs CSV - download only if missing
    downloadInputsFile();

    var installedNames = [];

    for (var i = 0; i < installations.length; i++) {

        installedNames.push(installations[i].bitness);
    }

    shell.Popup(
        "Upstox SETUP COMPLETED SUCCESSFULLY\n\n" +
        "AmiBroker Installed: " + installedNames.join(" & ") +
        "\n\nPython scripts: C:\\API\\Scripts" +
        "\nAFL files: AmiBroker Custom Formulas" +
        "\nInputs: C:\\API\\Files",
        0,
        "EasySimpleTrade - Upstox Setup",
        64
    );
}

// --------------------------------------------------
// EXECUTION
// --------------------------------------------------

try {

    SetupUpstox();

} catch (e) {

    shell.Popup(
        e.message || e.description || String(e),
        0,
        "EasySimpleTrade - Setup Error",
        16
    );
}
