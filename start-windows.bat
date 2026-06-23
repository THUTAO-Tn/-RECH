@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

where py >nul 2>nul
if errorlevel 1 (
  echo Python launcher not found.
  exit /b 1
)

set "CONFIG_FILE=%~dp0config.json"
set "PORT=80"
for /f "usebackq delims=" %%P in (`py -3 -c "import json, pathlib; p = pathlib.Path(r'%CONFIG_FILE%'); d = json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}; print(int(d.get('port', 80)))"`) do set "PORT=%%P"

start "WebUI Server" /min py "%~dp0server.py"

set "READY="
for /l %%I in (1,1,30) do (
  powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:%PORT%/).StatusCode -eq 200 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>nul
  if not errorlevel 1 (
    set "READY=1"
    goto :done
  )
  timeout /t 1 /nobreak >nul
)

echo Server did not start on port %PORT%.
exit /b 1

:done
echo Server started on http://127.0.0.1:%PORT%/
exit /b 0
