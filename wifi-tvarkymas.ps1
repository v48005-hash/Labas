# Wi-Fi diagnostika ir tvarkymas (Windows)
# Paleidimas: dešiniu pelės klavišu ant PowerShell -> "Run as administrator", tada:
#   powershell -ExecutionPolicy Bypass -File .\wifi-tvarkymas.ps1

$ErrorActionPreference = 'Continue'
function Antraste($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host "Paleisk kaip administratorius (Run as administrator)." -ForegroundColor Red; exit 1 }

Antraste "1. Wi-Fi signalas ir dažnis"
$wlan = netsh wlan show interfaces
$wlan | Select-String 'SSID|Signal|Radio type|Band|Channel|Receive rate|Transmit rate'
$sig = ($wlan | Select-String 'Signal\s*:\s*(\d+)%').Matches.Groups[1].Value
if ($sig -and [int]$sig -lt 60) { Write-Host "! Signalas silpnas ($sig%). Prieik arčiau maršrutizatoriaus arba perkelk jį." -ForegroundColor Yellow }
if ($wlan -match 'Channel\s*:\s*([1-9]|1[0-4])\s*$') { Write-Host "! Esi prisijungęs per 2,4 GHz. Jei maršrutizatorius turi 5 GHz tinklą, junkis prie jo." -ForegroundColor Yellow }

Antraste "2. Programos, kurios dabar naudoja tinklą"
Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue |
  Where-Object { $_.RemoteAddress -notmatch '^(127\.|::1)' } |
  Group-Object OwningProcess | Sort-Object Count -Descending | Select-Object -First 10 |
  ForEach-Object { $p = Get-Process -Id $_.Name -ErrorAction SilentlyContinue; "{0,-30} {1} jungtys" -f $p.ProcessName, $_.Count }
Write-Host "Žinomi „ryšio rijikai“, kuriuos verta patikrinti:" -ForegroundColor Gray
Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match 'OneDrive|Dropbox|GoogleDrive|steam|EpicGames|qbittorrent|utorrent|BitTorrent|Battle.net|Origin|EADesktop' } |
  Select-Object -ExpandProperty ProcessName -Unique | ForEach-Object { "  - $_" }

Antraste "3. Ryšio kokybė (ping į 8.8.8.8 ir maršrutizatorių)"
$gw = (Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1).NextHop
foreach ($h in @($gw, '8.8.8.8') | Where-Object { $_ }) {
  $r = Test-Connection $h -Count 20 -ErrorAction SilentlyContinue
  $lost = 20 - @($r).Count
  $avg = if ($r) { [math]::Round(($r | Measure-Object -Property ResponseTime -Average).Average) } else { 'n/a' }
  Write-Host ("{0,-16} vid. {1} ms, prarasta {2}/20" -f $h, $avg, $lost)
}
Write-Host "Jei iki maršrutizatoriaus ping didelis ar dingsta paketai, kaltas Wi-Fi. Jei tik iki 8.8.8.8, kaltas interneto tiekėjas." -ForegroundColor Gray

Antraste "4. Tvarkymas"
Write-Host "Valau DNS talpyklą ir atnaujinu IP..."
ipconfig /flushdns | Out-Null
ipconfig /release | Out-Null
ipconfig /renew | Out-Null

Write-Host "Išjungiu Wi-Fi adapterio energijos taupymą (jis dažnai lėtina ryšį)..."
Get-NetAdapter -Physical | Where-Object { $_.InterfaceDescription -match 'Wi-?Fi|Wireless|802\.11|WLAN' } | ForEach-Object {
  try { Disable-NetAdapterPowerManagement -Name $_.Name -ErrorAction Stop; "  $($_.Name): energijos taupymas išjungtas" } catch { "  $($_.Name): nepavyko ($($_.Exception.Message))" }
}

Write-Host "Riboju Windows Update siuntimą kitiems kompiuteriams (Delivery Optimization -> tik vietinis tinklas)..."
New-Item -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization' -Force | Out-Null
Set-ItemProperty -Path 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization' -Name DODownloadMode -Value 1 -Type DWord

Antraste "Baigta"
Write-Host "Jei vis dar lėta: perkrauk maršrutizatorių, nustatymuose pakeisk kanalą (2,4 GHz: 1, 6 arba 11) ir atnaujink jo programinę įrangą."
Write-Host "Nukopijuok šį išvedimą ir atsiųsk Claude, jei reikia tolesnės analizės."
