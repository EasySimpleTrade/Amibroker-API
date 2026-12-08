var shell = WScript.CreateObject("WScript.Shell");
var fso = WScript.CreateObject("Scripting.FileSystemObject");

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

    } catch (e) {
        throw new Error("Failed download: " + url + "\n" + e.description);
    }
}



// ==========================================
// PYTHON INSTALLATION
// ==========================================
function InstallPython() {

    var check = shell.Run(
        'cmd /c python --version',
        0,
        true
    );

    if (check === 0) {

        // Python already installed

    } else {

        var tempDir = shell.ExpandEnvironmentStrings("%TEMP%");
        var installer = tempDir + "\\python-3.13.16-amd64.exe";
        var url = "https://www.python.org/ftp/python/3.13.7/python-3.13.7-amd64.exe";

        downloadFile(url, installer);

        if (!fso.FileExists(installer)) {
            throw new Error("Python installer was not downloaded.");
        }

        var installResult = shell.Run(
            '"' + installer +
            '" /quiet InstallAllUsers=1 PrependPath=1 Include_test=0 Include_launcher=1 Include_pip=1 Shortcuts=1',
            1,
            true
        );

        if (installResult !== 0) {
            throw new Error(
                "Python installation failed. Exit code: " +
                installResult
            );
        }

        // Refresh PATH for current process
        var env = shell.Environment("PROCESS");

        env("PATH") =
            "C:\\Program Files\\Python313;" +
            "C:\\Program Files\\Python313\\Scripts;" +
            env("PATH");
    }
}


// ==========================================
// PIP PACKAGES & API FOLDERS
// ==========================================
function InstallPackagesAndFolders() {

    // Upgrade pip
    var result = shell.Run(
        'python.exe -m pip install --upgrade pip',
        1,
        true
    );

    if (result !== 0) {
        throw new Error(
            "pip upgrade failed. Exit code: " + result
        );
    }


    // Python packages
    var packages = [
        "requests==2.32.5",
        "pyotp==2.9.0",
        "websocket-client==1.9.0",
        "aiohttp==3.12.15",
        "pandas==2.3.2",
        "pywin32==311",
        "nest-asyncio==1.6.0",
        "PyJWT==2.10.1",
        "selenium==4.38.0",
        "webdriver-manager==4.0.2",
        "protobuf==7.35.1",
        "playwright==1.62.0"
    ];

    result = shell.Run(
        'python.exe -m pip install ' + packages.join(" "),
        1,
        true
    );

    if (result !== 0) {
        throw new Error(
            "Python package installation failed. Exit code: " +
            result
        );
    }


    // ------------------------------------------
    // Install Playwright Chromium
    // ------------------------------------------
    result = shell.Run(
        'python.exe -m playwright install chromium',
        1,
        true
    );

    if (result !== 0) {
        throw new Error(
            "Playwright Chromium installation failed. Exit code: " +
            result
        );
    }

    WScript.Echo("Python Installation Complete");

}


// ==========================================
// MAIN EXECUTION
// ==========================================
try {

    InstallPython();
    InstallPackagesAndFolders();

}
catch (err) {

    WScript.Echo(
        "Installation failed:\n\n" +
        (err.description || err.message || err)
    );

}

