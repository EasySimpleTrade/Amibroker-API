
var shell = WScript.CreateObject("WScript.Shell");
var fso = WScript.CreateObject("Scripting.FileSystemObject");

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

var API_DIR = "C:\\API";
var SCRIPTS_DIR = API_DIR + "\\Scripts";
var FILES_DIR = API_DIR + "\\Files";

var Shoonya_URL =
    "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/Shoonya/";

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
        "Shoonya Backfill.py",
        "Shoonya Candle Feed.py",
        "Shoonya EODData.py",
        "Shoonya HistData.py",
        "Shoonya Limits 1.py",
        "Shoonya Login 1.py",
        "Shoonya Tick Feed.py"
    ];

    for (var i = 0; i < files.length; i++) {

        var url = Shoonya_URL +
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
        "Shoonya Dashboard.afl",
        "Shoonya Equity Order.afl",
        "Shoonya O2O Order.afl",
        "Shoonya U2O Order.afl"
    ];

    for (var i = 0; i < files.length; i++) {

        var url = Shoonya_URL +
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

    var filePath = FILES_DIR + "\\ShoonyaInputs 1.csv";

    if (!fso.FileExists(filePath)) {

        downloadFile(
            Shoonya_URL + "ShoonyaInputs%201.csv",
            filePath
        );
    }
}

// --------------------------------------------------
// MAIN SETUP
// --------------------------------------------------

function SetupShoonya() {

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
        "Shoonya SETUP COMPLETED SUCCESSFULLY\n\n" +
        "AmiBroker Installed: " + installedNames.join(" & ") +
        "\n\nPython scripts: C:\\API\\Scripts" +
        "\nAFL files: AmiBroker Custom Formulas" +
        "\nInputs: C:\\API\\Files",
        0,
        "EasySimpleTrade - Shoonya Setup",
        64
    );
}

// --------------------------------------------------
// EXECUTION
// --------------------------------------------------

try {

    SetupShoonya();

} catch (e) {

    shell.Popup(
        e.message || e.description || String(e),
        0,
        "EasySimpleTrade - Setup Error",
        16
    );
}
