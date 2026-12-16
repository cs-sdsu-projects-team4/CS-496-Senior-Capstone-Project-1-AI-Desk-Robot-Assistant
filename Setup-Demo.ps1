$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw "Setup command failed (exit $LASTEXITCODE). See the error above." } }
if (-not (Test-Path "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe")) {
  Write-Host 'Installing Python 3.12 (first setup requires internet)...'
  winget install --id Python.Python.3.12 -e --accept-source-agreements --accept-package-agreements; Check-Exit
  $env:Path += ";$env:LOCALAPPDATA\Programs\Python\Launcher"
}
if (-not (Test-Path '.runtime\venv\Scripts\python.exe')) {
  & "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .runtime\venv; Check-Exit
}
$requirementsHash = (Get-FileHash requirements-demo.txt -Algorithm SHA256).Hash
$installedHash = if (Test-Path '.runtime\requirements.sha256') { Get-Content '.runtime\requirements.sha256' -Raw } else { '' }
if ($installedHash.Trim() -ne $requirementsHash) {
  & .runtime\venv\Scripts\python.exe -m pip install -r requirements-demo.txt; Check-Exit
  Set-Content '.runtime\requirements.sha256' $requirementsHash
}
$env:Path += ";$env:LOCALAPPDATA\Programs\Ollama;$env:LOCALAPPDATA\Microsoft\WinGet\Links"
if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
  winget install --id Ollama.Ollama -e --accept-source-agreements --accept-package-agreements; Check-Exit
  $env:Path += ";$env:LOCALAPPDATA\Programs\Ollama"
}
try { Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 2 | Out-Null }
catch { Start-Process ollama -ArgumentList 'serve' -WindowStyle Minimized; Start-Sleep -Seconds 3 }
$models = Invoke-RestMethod http://127.0.0.1:11434/api/tags -TimeoutSec 5
if (-not ($models.models.name -contains 'qwen2.5:1.5b')) { ollama pull qwen2.5:1.5b; Check-Exit }
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements; Check-Exit
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
}
New-Item -ItemType Directory -Force '.runtime\voices' | Out-Null
$base='https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ryan/low'
foreach ($file in @('en_US-ryan-low.onnx','en_US-ryan-low.onnx.json','MODEL_CARD')) {
  if (-not (Test-Path ".runtime\voices\$file")) { Invoke-WebRequest -UseBasicParsing "$base/$file" -OutFile ".runtime\voices\$file.part"; Move-Item ".runtime\voices\$file.part" ".runtime\voices\$file" -Force }
}
if (-not (Test-Path '.runtime\vosk-model-small-en-us-0.15')) {
  Invoke-WebRequest -UseBasicParsing 'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip' -OutFile '.runtime\vosk.zip'
  Expand-Archive '.runtime\vosk.zip' '.runtime' -Force
  Remove-Item '.runtime\vosk.zip'
}
Write-Host 'Allow Python through Windows Firewall on PRIVATE networks when prompted. Connect Android to the same Wi-Fi.'
& .runtime\venv\Scripts\python.exe local_demo.py; Check-Exit
