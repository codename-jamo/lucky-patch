@echo off
REM Builds the Android app from the current game files and copies it here as LuckyPatch.apk.
REM If an emulator or a phone (with USB debugging on) is connected, it also installs and opens it.
setlocal
cd /d "%~dp0android"

if exist "%USERPROFILE%\.jdks\jbr-21.0.11\bin\java.exe" (
  set "JAVA_HOME=%USERPROFILE%\.jdks\jbr-21.0.11"
) else (
  set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
)

echo Building Lucky Patch for Android...
call "%~dp0android\gradlew.bat" assembleDebug --console=plain -q
if errorlevel 1 (
  echo.
  echo BUILD FAILED - copy the messages above and show them to Claude.
  pause
  exit /b 1
)

copy /y "%LOCALAPPDATA%\LuckyPatchBuild\app\outputs\apk\debug\app-debug.apk" "%~dp0LuckyPatch.apk" >nul
echo Built: LuckyPatch.apk

set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
"%ADB%" get-state >nul 2>&1
if not errorlevel 1 (
  echo Installing on the connected device...
  "%ADB%" install -r "%~dp0LuckyPatch.apk"
  "%ADB%" shell am start -n com.luckypatch.game/.MainActivity >nul
)
echo Done.
pause
