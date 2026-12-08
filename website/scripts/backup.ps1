# gh1m backup helper (Windows PowerShell)
#
#   npm run backup
#   npm run backup -- -OutDir "D:\gh1m-backups"
#
# Produces a full D1 SQL export plus an R2 object listing. Store the output
# off Cloudflare (encrypted drive / password manager attachment / private repo).
# Restore drill: import the .sql into a scratch D1 database before relying on it.

param(
  [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"

$siteRoot = Split-Path -Parent $PSScriptRoot
if (-not $OutDir) { $OutDir = Join-Path $siteRoot "backups" }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
$d1File = Join-Path $OutDir "gh1m-d1-$stamp.sql"
$r2File = Join-Path $OutDir "gh1m-r2-$stamp.txt"

Write-Host "Exporting D1 -> $d1File"
Push-Location $siteRoot
try {
  npx wrangler d1 export gh1m --remote --output="$d1File"
  if ($LASTEXITCODE -ne 0) { throw "wrangler d1 export failed ($LASTEXITCODE)" }

  Write-Host "Listing R2 objects -> $r2File"
  npx wrangler r2 object list gh1m-files | Out-File -FilePath $r2File -Encoding utf8
  if ($LASTEXITCODE -ne 0) { Write-Warning "R2 listing failed; D1 export is still valid." }
} finally {
  Pop-Location
}

Write-Host ""
Write-Host "Backup written to $OutDir"
Write-Host "D1 database id: 0581b8b4-8e7a-467a-8def-757d3e9e5819"
Write-Host "R2 bucket:      gh1m-files"
Write-Host "Remember: test a restore into a scratch database at least once."
