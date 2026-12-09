# Create an isolated source snapshot for a v1.1.0 updater test. Nothing is
# modified in the checkout or its dist-releases folder. No release is published.
$ErrorActionPreference = 'Stop'
$repo = $PSScriptRoot
Push-Location $repo
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is required.' }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is required.' }
  if (-not (Get-Command tar -ErrorAction SilentlyContinue)) { throw 'Windows tar is required.' }
  $commit = (git rev-parse HEAD).Trim()
  if ($LASTEXITCODE -ne 0) { throw 'Could not read current commit.' }
  if ((git status --porcelain)) { Write-Warning 'Uncommitted changes will not be included; the snapshot uses committed HEAD only.' }
  $parent = Join-Path ([IO.Path]::GetTempPath()) ('IslamicLib-update-test-' + [guid]::NewGuid().ToString('N'))
  $snapshot = Join-Path $parent 'source'
  New-Item -ItemType Directory -Path $snapshot -Force | Out-Null
  $archive = Join-Path $parent 'source.tar'
  git archive --format=tar "--output=$archive" HEAD
  if ($LASTEXITCODE -ne 0) { throw 'Could not create source archive.' }
  tar -xf $archive -C $snapshot
  if ($LASTEXITCODE -ne 0) { throw 'Could not extract source archive.' }
  Set-Content -Path (Join-Path $snapshot '.islamiclib-update-test-snapshot') -Value $commit
  node (Join-Path $snapshot 'scripts/prepare-update-test.cjs') $snapshot
  if ($LASTEXITCODE -ne 0) { throw 'Could not prepare test versions.' }
  Write-Host "`nTest-only source (commit $commit): $snapshot"
  Write-Host "Test outputs will be in: $snapshot\dist-releases"
  Write-Host 'Do not publish the test build or use publish-release.bat in the snapshot.'
  Write-Host 'For Android in-place updates the test and release APKs must use the same signing key.'
} finally { Pop-Location }
