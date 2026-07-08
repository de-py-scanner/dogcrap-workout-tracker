$WshShell = New-Object -ComObject WScript.Shell
$BatchFile = Join-Path $PSScriptRoot "start-dashboard.bat"

# Desktop shortcut
$DesktopPath = [System.Environment]::GetFolderPath("Desktop")
$Shortcut = $WshShell.CreateShortcut((Join-Path $DesktopPath "DogCrap Tracker.lnk"))
$Shortcut.TargetPath = $BatchFile
$Shortcut.WorkingDirectory = $PSScriptRoot
$Shortcut.Description = "DogCrap Tracker"
$Shortcut.IconLocation = "shell32.dll,170"
$Shortcut.WindowStyle = 7
$Shortcut.Save()

# Startup shortcut
$StartupPath = [System.Environment]::GetFolderPath("Startup")
$StartupLink = $WshShell.CreateShortcut((Join-Path $StartupPath "DogCrap Tracker.lnk"))
$StartupLink.TargetPath = $BatchFile
$StartupLink.WorkingDirectory = $PSScriptRoot
$StartupLink.Description = "DogCrap Tracker"
$StartupLink.IconLocation = "shell32.dll,170"
$StartupLink.WindowStyle = 7
$StartupLink.Save()

Write-Host "Desktop + Startup shortcuts created for DogCrap Tracker"
