param(
  [string]$ApiBaseUrl = 'http://localhost:5000/api'
)

$ErrorActionPreference = 'Stop'

function Assert-Status {
  param([string]$Path, [int]$ExpectedStatus)
  try {
    $response = Invoke-WebRequest -Uri "$ApiBaseUrl$Path" -UseBasicParsing
    $status = [int]$response.StatusCode
  } catch {
    if ($null -eq $_.Exception.Response) { throw }
    $status = [int]$_.Exception.Response.StatusCode
  }
  if ($status -ne $ExpectedStatus) {
    throw "GET $Path tra ve $status, mong doi $ExpectedStatus"
  }
  Write-Host "PASS  GET $Path -> $status"
}

Assert-Status -Path '/health' -ExpectedStatus 200
Assert-Status -Path '/health/ready' -ExpectedStatus 200
Assert-Status -Path '/public/novels' -ExpectedStatus 200
Assert-Status -Path '/reading-progress' -ExpectedStatus 401
Assert-Status -Path '/dashboard/me' -ExpectedStatus 401

Write-Host 'Smoke test tuan 8 hoan tat.'
