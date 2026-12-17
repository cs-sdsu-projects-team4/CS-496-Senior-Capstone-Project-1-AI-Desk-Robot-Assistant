@echo off
cd /d "%~dp0"
rem Prefer Windows PowerShell's own modules when launched from another runtime.
set "PSModulePath=%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules;%PSModulePath%"
set "talo_arg="
if /i "%~1"=="-Check" set "talo_arg=-Check"
if /i "%~1"=="-Offline" set "talo_arg=-Offline"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Setup-Demo.ps1" %talo_arg%
set "talo_exit=%ERRORLEVEL%"
pause
exit /b %talo_exit%
