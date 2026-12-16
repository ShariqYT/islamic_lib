param([Parameter(Mandatory = $true)][string]$BuildScript)
$ErrorActionPreference = 'Stop'

# Export-Clixml encrypts SecureString values with Windows DPAPI for this user and machine.
# Environment overrides are useful for CI and never need to be written to a file.
function Get-PlainText([securestring]$Secret) {
    if ($null -eq $Secret) { return '' }
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secret)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-Secret([string]$Value) {
    return ConvertTo-SecureString -String $Value -AsPlainText -Force
}

try {
    $configDir = Join-Path $env:LOCALAPPDATA 'IslamicLib'
    $configPath = Join-Path $configDir 'android-signing.xml'
    $saved = $null
    if (Test-Path -LiteralPath $configPath -PathType Leaf) {
        try { $saved = Import-Clixml -LiteralPath $configPath }
        catch { throw 'Could not read saved signing settings. Remove the local signing settings file to set them up again.' }
    }
    $keystore = $env:ISLAMICLIB_ANDROID_KEYSTORE
    $alias = $env:ISLAMICLIB_ANDROID_KEY_ALIAS
    $storePassword = $env:ISLAMICLIB_ANDROID_STORE_PASSWORD
    $keyPassword = $env:ISLAMICLIB_ANDROID_KEY_PASSWORD
    if (-not $keystore -and $saved) { $keystore = $saved.Keystore }
    if (-not $alias -and $saved) { $alias = $saved.Alias }
    if (-not $storePassword -and $saved -and $saved.StorePassword) { $storePassword = Get-PlainText $saved.StorePassword }
    if (-not $keyPassword -and -not $env:ISLAMICLIB_ANDROID_STORE_PASSWORD -and $saved -and $saved.KeyPassword) { $keyPassword = Get-PlainText $saved.KeyPassword }
    $firstSetup = -not $saved
    if (-not $keystore -or -not $alias -or -not $storePassword) {
        Write-Host 'Android signing setup: use the existing key that signed your installed APK.'
        Write-Host 'Passwords are hidden and saved encrypted for this Windows account.'
        if (-not $keystore) { $keystore = (Read-Host 'Full path to existing keystore file').Trim().Trim('"') }
        if (-not $alias) { $alias = (Read-Host 'Existing key alias').Trim() }
        if (-not $storePassword) { $storePassword = Get-PlainText (Read-Host 'Keystore password' -AsSecureString) }
        if (-not $keyPassword) { $keyPassword = Get-PlainText (Read-Host 'Key password (press Enter if same as keystore)' -AsSecureString) }
    }
    if (-not $keystore -or -not (Test-Path -LiteralPath $keystore -PathType Leaf)) { throw 'Existing keystore file not found. Check the full path and try again.' }
    if (-not $alias -or -not $storePassword) { throw 'A key alias and keystore password are required.' }
    if (-not $keyPassword) { $keyPassword = $storePassword }
    # Validate the actual alias and credentials before saving or starting a long build.
    $env:ISLAMICLIB_ANDROID_KEYSTORE = $keystore
    $env:ISLAMICLIB_ANDROID_KEY_ALIAS = $alias
    $env:ISLAMICLIB_ANDROID_STORE_PASSWORD = $storePassword
    $env:ISLAMICLIB_ANDROID_KEY_PASSWORD = $keyPassword
    & keytool -list -keystore $keystore -alias $alias -storepass:env ISLAMICLIB_ANDROID_STORE_PASSWORD 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Keystore password or key alias is incorrect, or keytool is not on PATH. Existing signing settings were not changed.' }
    if ($firstSetup) {
        New-Item -ItemType Directory -Path $configDir -Force | Out-Null
        [pscustomobject]@{ Keystore = $keystore; Alias = $alias; StorePassword = (Get-Secret $storePassword); KeyPassword = (Get-Secret $keyPassword) } | Export-Clixml -LiteralPath $configPath
        Write-Host 'Signing settings saved for this Windows account.'
    }
    & $BuildScript --signing-ready
    exit $LASTEXITCODE
} catch {
    Write-Error $_
    exit 1
}
