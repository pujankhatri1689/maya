param(
  [switch]$Stop,
  [switch]$Dev
)

$projectDir = 'C:\Users\pujan\.gemini\antigravity\scratch\maya'
$viteCmd = Join-Path $projectDir 'node_modules\.bin\vite.cmd'
$port = 5175
$url = "http://localhost:$port/"

function Test-PortFast([int]$Port) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(100, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($iar)
      $client.Close()
      return $true
    }
    $client.Close()
    return $false
  } catch {
    return $false
  }
}

if ($Stop) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    if ($c.OwningProcess -gt 0 -and [int]$c.OwningProcess -ne $PID) {
      Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  }
  Write-Host 'Stopped Maya server.' -ForegroundColor DarkYellow
  return
}

if (-not (Test-PortFast $port)) {
  if (-not $Dev -and -not (Test-Path (Join-Path $projectDir 'dist\index.html'))) {
    Push-Location $projectDir
    try {
      & cmd.exe /c 'npm.cmd run build'
    } finally {
      Pop-Location
    }
  }

  $viteArgs = if ($Dev) {
    @('--port', "$port", '--host', '--strictPort')
  } else {
    @('preview', '--port', "$port", '--host', '--strictPort')
  }

  Write-Host 'Starting Maya...' -ForegroundColor DarkYellow
  Start-Process -FilePath $viteCmd `
    -ArgumentList $viteArgs `
    -WorkingDirectory $projectDir `
    -WindowStyle Hidden

  for ($i = 0; $i -lt 50; $i++) {
    if (Test-PortFast $port) { break }
    Start-Sleep -Milliseconds 80
  }
}

if (Test-PortFast $port) {
  $lanIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'vEthernet|Loopback' } |
    Select-Object -First 1 -ExpandProperty IPAddress
  Write-Host "Ready: $url" -ForegroundColor Green
  if ($lanIp) {
    Write-Host "Phone (same Wi-Fi): http://$($lanIp):$port/" -ForegroundColor Cyan
  }
  Start-Process $url
} else {
  Write-Warning "Maya server didn't start on $url."
}
