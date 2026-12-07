$ErrorActionPreference = 'Stop'
if (Get-Variable PSNativeCommandUseErrorActionPreference -ErrorAction SilentlyContinue) {
    $PSNativeCommandUseErrorActionPreference = $false
}
$root = Split-Path $PSScriptRoot -Parent
$fixture = Join-Path $PSScriptRoot ('.launcher-test-' + [guid]::NewGuid().ToString('N'))
$shellName = if ($PSVersionTable.PSEdition -eq 'Core') {
    if ([Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT) { 'pwsh.exe' } else { 'pwsh' }
} else { 'powershell.exe' }
$shell = Join-Path $PSHOME $shellName
if (-not (Test-Path $shell)) { $shell = (Get-Command $shellName -ErrorAction Stop).Source }
$environmentNames = @('USERPROFILE', 'TEST_MAVEN_MARKER', 'TEST_START_MARKER', 'TEST_MAVEN_EXIT', 'TEST_OCCUPIED')
$originalEnvironment = @{}
$fixtureCreated = $false
foreach ($name in $environmentNames) {
    $originalEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

function Assert-True([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}

try {
    if (Test-Path $fixture) { throw 'La carpeta aislada ya existe.' }
    New-Item -ItemType Directory -Path $fixture | Out-Null
    $fixtureCreated = $true
    foreach ($directory in @('DtosCompartidos', 'backend', 'bff', 'frontend\node_modules\@angular\cli\bin', '.m2\repository\com\dacs\DtosCompartidos\0.0.1-SNAPSHOT')) {
        New-Item -ItemType Directory -Force -Path (Join-Path $fixture $directory) | Out-Null
    }
    foreach ($file in @('DtosCompartidos\pom.xml', 'backend\pom.xml', 'bff\pom.xml', 'frontend\package.json', 'frontend\node_modules\@angular\cli\bin\ng.js', '.m2\repository\com\dacs\DtosCompartidos\0.0.1-SNAPSHOT\DtosCompartidos-0.0.1-SNAPSHOT.jar')) {
        Set-Content -Path (Join-Path $fixture $file) -Value 'fixture'
    }

    $scriptText = Get-Content -Raw (Join-Path $root 'start-local.ps1')
    $tokens = $null
    $errors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseInput($scriptText, [ref]$tokens, [ref]$errors)
    Assert-True ($errors.Count -eq 0) 'El lanzador no tiene sintaxis válida.'
    $replacements = @{
        'Test-TcpPort' = @'
function Test-TcpPort {
    param([string]$HostName, [int]$Port)
    if ($Port -in @(5432, 8080)) { return $true }
    if ($Port -eq 9002) { return $false }
    if ($env:TEST_OCCUPIED -eq "$Port") { return $true }
    if (Test-Path $env:TEST_START_MARKER) {
        return @(Get-Content $env:TEST_START_MARKER).Count -ge 3
    }
    return $false
}
'@
        'Get-CommandPath' = 'function Get-CommandPath { param([string]$Name) return "simulado" }'
    }
    $functions = $ast.FindAll({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -in @('Test-TcpPort', 'Get-CommandPath') }, $true)
    foreach ($function in ($functions | Sort-Object { $_.Extent.StartOffset } -Descending)) {
        $scriptText = $scriptText.Remove($function.Extent.StartOffset, $function.Extent.EndOffset - $function.Extent.StartOffset).Insert($function.Extent.StartOffset, $replacements[$function.Name])
    }
    $mocks = @'
function mvn {
    Add-Content $env:TEST_MAVEN_MARKER ($args -join ' ')
    $global:LASTEXITCODE = [int]$env:TEST_MAVEN_EXIT
}
function Start-Process {
    param($FilePath, $ArgumentList, $WorkingDirectory, [switch]$PassThru)
    Add-Content $env:TEST_START_MARKER 'start'
    return [pscustomobject]@{ Id = 12345 }
}
'@
    $scriptText = $scriptText.Replace('$root = if ($RepoRoot)', "$mocks`n`$root = if (`$RepoRoot)")
    $simulatedScript = Join-Path $fixture 'simulated-launcher.ps1'
    Set-Content -Path $simulatedScript -Value $scriptText -Encoding UTF8

    $env:USERPROFILE = $fixture
    $env:TEST_MAVEN_MARKER = Join-Path $fixture 'maven.calls'
    $env:TEST_START_MARKER = Join-Path $fixture 'start.calls'
    $env:TEST_MAVEN_EXIT = '0'
    $env:TEST_OCCUPIED = ''

    $output = & $shell -NoProfile -File $simulatedScript -RepoRoot $fixture -ValidateOnly 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0) "ValidateOnly falló: $output"
    Assert-True (-not (Test-Path $env:TEST_MAVEN_MARKER)) 'ValidateOnly ejecutó Maven.'
    Assert-True (-not (Test-Path $env:TEST_START_MARKER)) 'ValidateOnly abrió servicios.'

    $env:TEST_OCCUPIED = '9001'
    $output = & $shell -NoProfile -File $simulatedScript -RepoRoot $fixture -ValidateOnly 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -ne 0 -and $output -match '9001') 'ValidateOnly no detectó un puerto ocupado.'
    Assert-True (-not (Test-Path $env:TEST_MAVEN_MARKER)) 'Puerto ocupado ejecutó Maven.'

    $env:TEST_OCCUPIED = ''
    $env:TEST_MAVEN_EXIT = '1'
    $output = & $shell -NoProfile -File $simulatedScript -RepoRoot $fixture 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -ne 0 -and $output -match 'Maven no pudo instalar') "No se propagó el fallo de Maven: $output"
    Assert-True (Test-Path $env:TEST_MAVEN_MARKER) 'No se intentó instalar los DTOs.'
    Assert-True (-not (Test-Path $env:TEST_START_MARKER)) 'Se iniciaron servicios después del fallo Maven.'

    $env:TEST_MAVEN_EXIT = '0'
    $output = & $shell -NoProfile -File $simulatedScript -RepoRoot $fixture 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -eq 0) "Inicio simulado falló: $output"
    Assert-True (@(Get-Content $env:TEST_MAVEN_MARKER).Count -eq 2) 'El inicio real debe reinstalar incluso con un JAR previo sin POM.'
    Assert-True ((Get-Content $env:TEST_MAVEN_MARKER | Select-Object -Last 1) -match 'clean install -DskipTests') 'Maven debe reconstruir los DTOs desde fuentes.'
    Assert-True (@(Get-Content $env:TEST_START_MARKER).Count -eq 3) 'No se intentaron los tres servicios.'
    Write-Host 'OK: validación, puertos y preparación Maven del lanzador (simulados).'
}
finally {
    foreach ($name in $environmentNames) {
        [Environment]::SetEnvironmentVariable($name, $originalEnvironment[$name], 'Process')
    }
    if ($fixtureCreated) { Remove-Item -Recurse -Force $fixture }
}
