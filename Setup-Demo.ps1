param([switch]$Check, [switch]$Offline)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location $PSScriptRoot
$demoPython = Join-Path $PSScriptRoot '.runtime\venv\Scripts\python.exe'
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw "Setup command failed (exit $LASTEXITCODE). See the error above." } }
function Require-Winget {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'Install Microsoft App Installer (winget), then run Start Demo.cmd again.' }
}
$python312 = $null
if (Get-Command py -ErrorAction SilentlyContinue) {
  try { $python312 = & py -3.12 -c "import sys; print(sys.executable)" 2>$null; if ($LASTEXITCODE -ne 0) { $python312 = $null } }
  catch { $python312 = $null }
}
if (-not $python312) {
  $candidate = "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe"
  if (-not (Test-Path -LiteralPath $candidate)) {
    Require-Winget
    Write-Host 'Installing Python 3.12 (first setup requires internet)...'
    winget install --id Python.Python.3.12 -e --scope user --accept-source-agreements --accept-package-agreements; Check-Exit
  }
  if (-not (Test-Path -LiteralPath $candidate)) { throw 'Python 3.12 was not found after installation. Restart the terminal and retry.' }
  $python312 = $candidate
}
$venvWorks = $false
if (Test-Path -LiteralPath $demoPython) {
  try { & $demoPython -c 'import sys; assert sys.version_info[:2] == (3, 12)' 2>$null; $venvWorks = ($LASTEXITCODE -eq 0) } catch { $venvWorks = $false }
}
if (-not $venvWorks) {
  Write-Host 'Preparing the Python environment for this computer...'
  & $python312 -m venv .runtime\venv; Check-Exit
  if (Test-Path '.runtime\requirements.sha256') { Remove-Item '.runtime\requirements.sha256' }
}
$requirementsHash = (Get-FileHash requirements-demo.txt -Algorithm SHA256).Hash
$installedHash = if (Test-Path '.runtime\requirements.sha256') { Get-Content '.runtime\requirements.sha256' -Raw } else { '' }
$dependenciesWork = $false
if ($installedHash.Trim() -eq $requirementsHash) {
  try { & $demoPython -c 'import flask, requests, waitress, piper_tts, vosk' 2>$null; $dependenciesWork = ($LASTEXITCODE -eq 0) } catch { $dependenciesWork = $false }
}
if (-not $dependenciesWork) {
  & $demoPython -m pip install -r requirements-demo.txt; Check-Exit
  Set-Content '.runtime\requirements.sha256' $requirementsHash
}
$env:Path += ";$env:LOCALAPPDATA\Programs\Ollama;$env:LOCALAPPDATA\Microsoft\WinGet\Links"
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  Require-Winget
  winget install --id Ollama.Ollama -e --accept-source-agreements --accept-package-agreements; Check-Exit
  $env:Path += ";$env:LOCALAPPDATA\Programs\Ollama"
}
try { Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 2 | Out-Null }
catch { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden }
$models = $null
for ($attempt = 0; $attempt -lt 30; $attempt++) {
  try { $models = Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 2; break }
  catch { Start-Sleep -Seconds 1 }
}
if ($null -eq $models) { throw 'Ollama did not start. Open Ollama and run Start Demo.cmd again.' }
$modelName = if ($env:ROBOT_LOCAL_MODEL) { $env:ROBOT_LOCAL_MODEL } else { 'qwen2.5:1.5b' }
if (-not ($models.models.name -contains $modelName)) { ollama pull $modelName; Check-Exit }
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  Require-Winget
  winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements; Check-Exit
  $env:Path += ';' + [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { throw 'FFmpeg was installed but could not be found. Reopen the terminal and retry.' }
New-Item -ItemType Directory -Force '.runtime\voices' | Out-Null
$base='https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ryan/low'
foreach ($file in @('en_US-ryan-low.onnx','en_US-ryan-low.onnx.json','MODEL_CARD')) {
  if (-not (Test-Path ".runtime\voices\$file")) { Write-Host "Downloading offline voice: $file"; Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile ".runtime\voices\$file.part"; Move-Item ".runtime\voices\$file.part" ".runtime\voices\$file" -Force }
}
if (-not (Test-Path '.runtime\vosk-model-small-en-us-0.15\am\final.mdl')) {
  Write-Host 'Downloading and unpacking the offline English speech model...'
  Invoke-WebRequest -UseBasicParsing 'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip' -OutFile '.runtime\vosk.zip'
  Expand-Archive '.runtime\vosk.zip' '.runtime' -Force
  Remove-Item '.runtime\vosk.zip'
  if (-not (Test-Path '.runtime\vosk-model-small-en-us-0.15\am\final.mdl')) { throw 'Speech model extraction failed. Retry setup.' }
}
if ($Check) {
  & $demoPython local_demo.py --check
  Check-Exit
  return
}
if ($Offline) { $env:TALO_OFFLINE = '1' }
Write-Host 'Allow Python through Windows Firewall on PRIVATE networks when prompted. Connect Android to the same Wi-Fi.'
& $demoPython local_demo.py
Check-Exit
