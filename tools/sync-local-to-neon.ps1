# Sync local PostgreSQL data (novelverse_ai) to Neon PostgreSQL Cloud safely.
# - Reads local DATABASE_URL from backend/.env without printing secrets.
# - Exports and imports all 13 tables in parent -> child FK order (no superuser needed on Neon).
$ErrorActionPreference = 'Stop'

$pgBin = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin' -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $pgBin) {
  throw 'PostgreSQL bin folder (pg_dump / psql) not found.'
}
$pgDump = Join-Path $pgBin 'pg_dump.exe'
$psql   = Join-Path $pgBin 'psql.exe'

# 1. Read local DATABASE_URL from backend/.env silently
$envPath = Join-Path $PSScriptRoot '..\backend\.env'
if (-not (Test-Path $envPath)) { throw "File not found: $envPath" }
$localLine = Get-Content $envPath | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
if (-not $localLine) { throw 'DATABASE_URL not found in backend/.env' }
$localUrl = ($localLine -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
$localPgUrl = ($localUrl -replace '\?schema=public', '')

# 2. Prompt securely for Neon DATABASE_URL (hidden input)
$secNeon = Read-Host -AsSecureString 'Paste Neon DATABASE_URL (postgresql://...neon.tech/...) and press Enter'
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secNeon)
try {
  $neonUrl = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim()
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

# Strip optional "psql '...'" or quotes if user pasted directly from Neon snippet
$neonUrl = ($neonUrl -replace '^psql\s+', '').Trim().Trim('"').Trim("'")
if ($neonUrl -notmatch '^postgresql://.*neon\.tech/') {
  throw 'Invalid Neon URL (must start with postgresql:// and contain neon.tech/).'
}

# Exact parent -> child FK order matching backend/prisma/schema.prisma
$orderedTables = @(
  'public.users',
  'public.email_otps',
  'public.genres',
  'public.novels',
  'public.project_members',
  'public.novel_genres',
  'public.glossary_terms',
  'public.chapters',
  'public.chapter_segments',
  'public.ai_usage_logs',
  'public.translation_qa_issues',
  'public.reading_progress',
  'public.moderation_logs'
)

$tmpDir = Join-Path $env:TEMP ('nv_neon_sync_' + [Guid]::NewGuid().ToString('N'))
$tmpSql = Join-Path $tmpDir 'payload.sql'
try {
  New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  $env:PGCLIENTENCODING = 'UTF8'

  Write-Host '[1/3] Exporting 13 tables in FK order from local PostgreSQL (raw UTF-8)...' -ForegroundColor Cyan
  $outStream = [System.IO.File]::Create($tmpSql)
  try {
    $headerBytes = $utf8NoBom.GetBytes("SET client_encoding = 'UTF8';`nBEGIN;`n")
    $outStream.Write($headerBytes, 0, $headerBytes.Length)

    $idx = 0
    foreach ($tbl in $orderedTables) {
      $idx++
      $partFile = Join-Path $tmpDir ("part_{0:D2}.sql" -f $idx)
      # Write directly to file via --file so PowerShell 5.1 OEM console encoding never touches UTF-8 bytes
      & $pgDump $localPgUrl --data-only --column-inserts --encoding=UTF8 --table=$tbl --file=$partFile
      if ($LASTEXITCODE -ne 0) { throw "pg_dump failed on $tbl" }
      $partBytes = [System.IO.File]::ReadAllBytes($partFile)
      if ($partBytes.Length -gt 0) {
        $outStream.Write($partBytes, 0, $partBytes.Length)
        $nl = $utf8NoBom.GetBytes("`n")
        $outStream.Write($nl, 0, $nl.Length)
      }
    }

    $footerBytes = $utf8NoBom.GetBytes("COMMIT;`n")
    $outStream.Write($footerBytes, 0, $footerBytes.Length)
  } finally {
    $outStream.Dispose()
  }

  Write-Host '[2/3] Clearing old rows on Neon (preserving 13-table schema)...' -ForegroundColor Cyan
  $revTables = @($orderedTables)
  [Array]::Reverse($revTables)
  $truncateSql = 'TRUNCATE TABLE ' + ($revTables -join ', ') + ' RESTART IDENTITY CASCADE;'
  $truncateSql | & $psql $neonUrl -v ON_ERROR_STOP=1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Failed to truncate tables on Neon.' }

  Write-Host '[3/3] Importing all local UTF-8 data to Neon Cloud...' -ForegroundColor Cyan
  & $psql $neonUrl -v ON_ERROR_STOP=1 -f $tmpSql | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Failed to import SQL data to Neon.' }

  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Host '=== SYNC COMPLETE - NEON ROW COUNTS ===' -ForegroundColor Green
  $countSql = "SELECT 'users' AS tbl, COUNT(*) FROM users UNION ALL SELECT 'genres', COUNT(*) FROM genres UNION ALL SELECT 'novels', COUNT(*) FROM novels UNION ALL SELECT 'chapters', COUNT(*) FROM chapters;"
  $countSql | & $psql $neonUrl
} finally {
  if (Test-Path $tmpDir) { Remove-Item -Recurse -Force $tmpDir }
}
