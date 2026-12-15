@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (py -3 server.py & goto done)
where python >nul 2>nul
if not errorlevel 1 (python server.py & goto done)
for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$p = Get-ChildItem 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime*\dependencies\python\python.exe' -ErrorAction SilentlyContinue ^| Sort-Object FullName -Descending ^| Select-Object -First 1 -ExpandProperty FullName; if ($p) { $p }"`) do set "ROBOT_PYTHON=%%P"
if defined ROBOT_PYTHON ("%ROBOT_PYTHON%" server.py & goto done)
echo Python was not found. Install Python 3 from python.org, then try again.
:done
pause
