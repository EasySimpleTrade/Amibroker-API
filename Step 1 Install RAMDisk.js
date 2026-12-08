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
        }
    } catch(e) {
        WScript.Echo("Failed download: " + url);
    }
}

function makeDir(path) {
    if (!fso.FolderExists(path)) {
        shell.Run('cmd /c mkdir "' + path + '"', 0, true);
    }
}



// ==========================================
// IMDISK INSTALLATION
// ==========================================
function InstallImDisk() {

    //WScript.Echo("\n--- Installing ImDisk ---");

    var tempDir = shell.ExpandEnvironmentStrings("%TEMP%");
    var cabFile = tempDir + "\\ImDisk.cab";
    var extractFolder = tempDir + "\\ImDisk";
    var configFile = extractFolder + "\\config.exe";
    var ramdiskUI = "C:\\Program Files\\ImDisk\\RamdiskUI.exe";

    try {

        // ------------------------------------------
        // Download ImDisk CAB
        // ------------------------------------------
        //WScript.Echo("Downloading ImDisk...");

        downloadFile(
            "https://raw.githubusercontent.com/EasySimpleTrade/Amibroker-API/main/ImDisk.cab",
            cabFile
        );

        if (!fso.FileExists(cabFile)) {
            throw new Error("ImDisk download failed. CAB file was not created.");
        }

        //WScript.Echo("ImDisk download completed.");


        // ------------------------------------------
        // Create extraction folder
        // ------------------------------------------
        //WScript.Echo("Preparing extraction folder...");

        makeDir(extractFolder);

        if (!fso.FolderExists(extractFolder)) {
            throw new Error("Could not create ImDisk extraction folder:\n" + extractFolder);
        }


        // ------------------------------------------
        // Extract CAB
        // ------------------------------------------
        //WScript.Echo("Extracting ImDisk...");

        var extractResult = shell.Run(
            'expand -f:* "' + cabFile + '" "' + extractFolder + '"',
            0,
            true
        );

        if (extractResult !== 0) {
            throw new Error(
                "ImDisk CAB extraction failed.\nExit code: " + extractResult
            );
        }

        if (!fso.FileExists(configFile)) {
            throw new Error(
                "ImDisk extraction completed, but config.exe was not found."
            );
        }

        //WScript.Echo("ImDisk extraction completed.");


        // ------------------------------------------
        // Install ImDisk
        // ------------------------------------------
        //WScript.Echo("Installing ImDisk silently...");

        var installResult = shell.Run(
            '"' + configFile +
            '" /silent /fullsilent /installfolder:"C:\\Program Files\\ImDisk" /menu_entries:0 /shortcuts_desktop:0',
            1,
            true
        );

        if (installResult !== 0) {
            throw new Error(
                "ImDisk installation failed.\nExit code: " + installResult
            );
        }

        //WScript.Echo("ImDisk installation completed.");


        // ------------------------------------------
        // Verify RamdiskUI
        // ------------------------------------------
        if (!fso.FileExists(ramdiskUI)) {
            throw new Error(
                "ImDisk installation reported success, but RamdiskUI.exe was not found:\n" +
                ramdiskUI
            );
        }


        // ------------------------------------------
        // Launch RamdiskUI
        // ------------------------------------------
        //WScript.Echo("Opening ImDisk Ramdisk UI...");

        shell.Run('"' + ramdiskUI + '"', 1, false);

        //WScript.Echo("ImDisk setup completed successfully.");

    }
    catch (err) {

        WScript.Echo("\n==========================================");
        WScript.Echo("  IMDISK INSTALLATION FAILED");
        WScript.Echo("==========================================");
        WScript.Echo(err.description || err.message || err);
        WScript.Echo("==========================================\n");

        // Re-throw so the MAIN EXECUTION FLOW
        throw err;
    }
    finally {

        // ------------------------------------------
        // Cleanup temporary files
        // ------------------------------------------
        try {

            if (fso.FileExists(cabFile)) {
                fso.DeleteFile(cabFile, true);
            }

            if (fso.FolderExists(extractFolder)) {
                fso.DeleteFolder(extractFolder, true);
            }

        }
        catch (cleanupErr) {

            // Cleanup failure should NOT make
            // a successful ImDisk installation fail.
            WScript.Echo(
                "Warning: Could not completely clean temporary ImDisk files."
            );
        }
    }
}

InstallImDisk();