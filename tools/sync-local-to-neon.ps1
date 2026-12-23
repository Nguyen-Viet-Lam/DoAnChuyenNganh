<#
.SYNOPSIS
  Đồng bộ dữ liệu từ PostgreSQL cục bộ (novelverse_ai) lên Neon PostgreSQL Cloud an toàn.
  - Không lưu hay in mật khẩu DATABASE_URL ra màn hình hoặc Git.
  - Xuất và nạp 13 bảng theo đúng thứ tự khóa ngoại cha -> con (tương thích 100% Neon không cần quyền superuser).
#>
$ErrorActionPreference = 'Stop'

$pgBin = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin' -Directory -ErrorAction SilentlyContinue |
  Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $pgBin) {
  throw 'Không tìm thấy thư mục PostgreSQL\*\bin (pg_dump / psql).'
}
$pgDump = Join-Path $pgBin 'pg_dump.exe'
$psql   = Join-Path $pgBin 'psql.exe'

# 1. Đọc LOCAL DATABASE_URL từ backend/.env mà không in ra màn hình
$envPath = Join-Path $PSScriptRoot '..\backend\.env'
if (-not (Test-Path $envPath)) { throw "Không tìm thấy $envPath" }
$localLine = Get-Content $envPath | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
if (-not $localLine) { throw 'Không tìm thấy DATABASE_URL trong backend/.env' }
$localUrl = ($localLine -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
$localPgUrl = ($localUrl -replace '\?schema=public', '')

# 2. Nhập an toàn NEON DATABASE_URL (ẩn ký tự khi dán)
$secNeon = Read-Host -AsSecureString 'Dán Neon DATABASE_URL (postgresql://...neon.tech/...) rồi nhấn Enter'
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secNeon)
try {
  $neonUrl = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim().Trim('"').Trim("'")
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
if ($neonUrl -notmatch '^postgresql://.*neon\.tech/') {
  throw 'Chuỗi Neon không hợp lệ (cần bắt đầu bằng postgresql:// và chứa neon.tech/).'
}

# Thứ tự 13 bảng từ cha -> con theo schema.prisma để không lỗi khóa ngoại trên Neon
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

$tmpSql = Join-Path $env:TEMP ("nv_neon_sync_" + [Guid]::NewGuid().ToString('N') + '.sql')
try {
  Write-Host '[1/3] Đang xuất 13 bảng theo thứ tự khóa ngoại từ PostgreSQL cục bộ...' -ForegroundColor Cyan
  "BEGIN;`n" | Set-Content -Path $tmpSql -Encoding UTF8
  foreach ($tbl in $orderedTables) {
    $chunk = & $pgDump $localPgUrl --data-only --column-inserts --table=$tbl
    if ($LASTEXITCODE -ne 0) { throw "pg_dump thất bại ở bảng $tbl" }
    ($chunk -join "`n") + "`n" | Add-Content -Path $tmpSql -Encoding UTF8
  }
  "COMMIT;`n" | Add-Content -Path $tmpSql -Encoding UTF8

  Write-Host '[2/3] Đang làm sạch dữ liệu cũ trên Neon (giữ nguyên cấu trúc 13 bảng)...' -ForegroundColor Cyan
  $truncateSql = 'TRUNCATE TABLE ' + (($orderedTables | Sort-Object -Descending) -join ', ') + ' RESTART IDENTITY CASCADE;'
  $truncateSql | & $psql $neonUrl -v ON_ERROR_STOP=1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Không thể làm sạch bảng trên Neon.' }

  Write-Host '[3/3] Đang nạp toàn bộ dữ liệu lên Neon...' -ForegroundColor Cyan
  & $psql $neonUrl -v ON_ERROR_STOP=1 -f $tmpSql | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Nạp dữ liệu lên Neon thất bại.' }

  Write-Host '=== ĐỒNG BỘ HOÀN TẤT — KIỂM ĐẾM DỮ LIỆU TRÊN NEON ===' -ForegroundColor Green
  "SELECT 'users' AS tbl, COUNT(*) FROM users UNION ALL SELECT 'genres', COUNT(*) FROM genres UNION ALL SELECT 'novels', COUNT(*) FROM novels UNION ALL SELECT 'chapters', COUNT(*) FROM chapters;" | & $psql $neonUrl
} finally {
  if (Test-Path $tmpSql) { Remove-Item -Force $tmpSql }
}
