[CmdletBinding()]
param(
    [ValidateSet('backend', 'bff', 'frontend')]
    [string]$Service,
    [string]$RepoRoot,
    [string]$PostgresHost = 'localhost',
    [ValidateRange(1, 65535)]
    [int]$PostgresPort = 5432,
    [string]$KeycloakHost = 'localhost',
    [ValidateRange(1, 65535)]
    [int]$KeycloakPort = 8080,
    [string]$NginxHost,
    [ValidateRange(1, 65535)]
    [int]$NginxPort = 443,
    [ValidateRange(1, 600)]
    [int]$ReadinessTimeoutSeconds = 60,
    [switch]$ValidateOnly
)

$ErrorActionPreference = 'Stop'

function Test-TcpPort {
    param(
        [Parameter(Mandatory)]
        [string]$HostName,
        [Parameter(Mandatory)]
        [int]$Port
    )

    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $result = $client.BeginConnect($HostName, $Port, $null, $null)
        if (-not $result.AsyncWaitHandle.WaitOne(1200)) {
            return $false
        }

        $client.EndConnect($result)
        return $true
    }
    catch {
        return $false
    }
    finally {
        $client.Dispose()
    }
}

function Get-CommandPath {
    param([Parameter(Mandatory)][string]$Name)

    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if ($null -eq $command) {
        return $null
    }

    return $command.Source
}

if ($Service) {
    if (-not $RepoRoot) {
        throw 'El modo de servicio requiere la ruta raíz del repositorio.'
    }

    $logDirectory = Join-Path $RepoRoot 'logs\dev-start'
    New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
    $logPath = Join-Path $logDirectory "$Service.log"
    Add-Content -Path $logPath -Value "`r`n===== Inicio de $Service - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="
    $host.UI.RawUI.WindowTitle = "DACS - $Service"
    Set-Location $RepoRoot

    try {
        switch ($Service) {
            'backend' {
                Set-Location (Join-Path $RepoRoot 'backend')
                Write-Host "Iniciando Backend. Salida visible y log: $logPath"
                & mvn spring-boot:run 2>&1 | Tee-Object -FilePath $logPath -Append
            }
            'bff' {
                Set-Location (Join-Path $RepoRoot 'bff')
                Write-Host "Iniciando BFF. Salida visible y log: $logPath"
                & mvn spring-boot:run 2>&1 | Tee-Object -FilePath $logPath -Append
            }
            'frontend' {
                Set-Location (Join-Path $RepoRoot 'frontend')
                Write-Host "Iniciando frontend en 0.0.0.0:4200 para permitir acceso desde Docker. Log: $logPath"
                & pnpm exec ng serve --host 0.0.0.0 --port 4200 2>&1 | Tee-Object -FilePath $logPath -Append
            }
        }

        $serviceExitCode = $LASTEXITCODE
        if ($null -eq $serviceExitCode) {
            $serviceExitCode = 0
        }

        if ($serviceExitCode -ne 0) {
            Write-Host "ERROR: $Service terminó con código $serviceExitCode. Revisa $logPath" -ForegroundColor Red
        }
        else {
            Write-Host "$Service terminó. Revisa el log para confirmar el resultado: $logPath" -ForegroundColor Yellow
        }
    }
    catch {
        $message = "ERROR de arranque ($Service): $($_.Exception.Message)"
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $logPath -Value $message
    }

    exit 1
}

$root = if ($RepoRoot) { (Resolve-Path $RepoRoot).Path } else { $PSScriptRoot }
$logDirectory = Join-Path $root 'logs\dev-start'
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
$launcherLogPath = Join-Path $logDirectory 'launcher.log'
Add-Content -Path $launcherLogPath -Value "`r`n===== Inicio del lanzador - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ====="

$missingCommands = @()
foreach ($commandName in @('java', 'mvn', 'node', 'pnpm')) {
    if (-not (Get-CommandPath $commandName)) {
        $missingCommands += $commandName
    }
}
if ($missingCommands.Count -gt 0) {
    Write-Host "ERROR: faltan dependencias en PATH: $($missingCommands -join ', ')." -ForegroundColor Red
    exit 1
}
Write-Host 'Preflight: se detectan ejecutables, pero no se verifican sus versiones. Confirma los requisitos del README.'

if (-not (Test-Path (Join-Path $root 'frontend\node_modules\@angular\cli\bin\ng.js'))) {
    Write-Host 'ERROR: faltan dependencias del frontend. Ejecuta pnpm install en frontend antes de iniciar.' -ForegroundColor Red
    exit 1
}

$requiredFiles = @(
    'DtosCompartidos\pom.xml',
    'backend\pom.xml',
    'bff\pom.xml',
    'frontend\package.json'
)
foreach ($relativePath in $requiredFiles) {
    if (-not (Test-Path (Join-Path $root $relativePath))) {
        Write-Host "ERROR: no se encontró el archivo requerido $relativePath en $root." -ForegroundColor Red
        exit 1
    }
}

Write-Host "Precondiciones de servicios externos (solo lectura) en ${root}:"
$missingDependencies = @()
foreach ($dependency in @(
    @{ Name = 'PostgreSQL'; Host = $PostgresHost; Port = $PostgresPort },
    @{ Name = 'Keycloak'; Host = $KeycloakHost; Port = $KeycloakPort }
)) {
    if (Test-TcpPort -HostName $dependency.Host -Port $dependency.Port) {
        $message = "OK: $($dependency.Name) responde en $($dependency.Host):$($dependency.Port)."
        Write-Host "  $message"
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
    else {
        $message = "ERROR: no responde la dependencia obligatoria $($dependency.Name) en $($dependency.Host):$($dependency.Port). Iníciala manualmente antes de volver a ejecutar."
        Write-Host "  $message" -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
        $missingDependencies += $dependency.Name
    }
}

if ($missingDependencies.Count -gt 0) {
    $message = "ERROR: preflight bloqueado; falta(n) dependencia(s) obligatoria(s): $($missingDependencies -join ', '). No se abrirán terminales."
    Write-Host $message -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    exit 1
}

if ($NginxHost) {
    if (Test-TcpPort -HostName $NginxHost -Port $NginxPort) {
        Write-Host "  OK: hay un servicio TCP en $NginxHost`:$NginxPort (sin comprobar ni controlar rutas Nginx)."
    }
    else {
        Write-Host "  AVISO: no se detecta Nginx/servicio TCP en $NginxHost`:$NginxPort. Comprueba tu configuración externa." -ForegroundColor Yellow
    }
}
else {
    Write-Host '  Nginx externo no comprobado: indica -NginxHost y, si aplica, -NginxPort. El lanzador no gestiona Nginx.'
}

if ($env:MS_CONECTOR_URL) {
    Write-Host '  MS_CONECTOR_URL está definida y será heredada por Backend y BFF.'
}
else {
    $env:MS_CONECTOR_URL = 'http://localhost:9002/conector'
    Write-Host '  MS_CONECTOR_URL configurada localmente en http://localhost:9002/conector para Backend y BFF.'
}

if (Test-TcpPort -HostName 'localhost' -Port 9002) {
    Write-Host '  OK: Conector responde en localhost:9002.'
}
else {
    Write-Host '  AVISO: conector no disponible en localhost:9002. Inícialo con Compose respetando la configuración de Keycloak de tu instalación.' -ForegroundColor Yellow
}

$services = @(
    @{ Name = 'backend'; Port = 9003 },
    @{ Name = 'bff'; Port = 9001 },
    @{ Name = 'frontend'; Port = 4200 }
)

$occupiedPorts = @()
foreach ($item in $services) {
    if (Test-TcpPort -HostName 'localhost' -Port $item.Port) {
        $occupiedPorts += "$($item.Name):$($item.Port)"
    }
}
if ($occupiedPorts.Count -gt 0) {
    Write-Host "ERROR: puertos de aplicación ocupados: $($occupiedPorts -join ', '). No se abrirán terminales." -ForegroundColor Red
    exit 1
}

if ($ValidateOnly) {
    Write-Host 'Validación completada: no se instalaron DTOs ni se inició ningún servicio.'
    exit 0
}

Write-Host 'Instalando los DTOs compartidos desde las fuentes con la configuración Maven actual...'
$sharedPom = Join-Path $root 'DtosCompartidos\pom.xml'
Push-Location $root
try {
    & mvn -f $sharedPom clean install -DskipTests
    if ($LASTEXITCODE -ne 0) {
        throw "Maven no pudo instalar DtosCompartidos (código $LASTEXITCODE). No se abrirán terminales."
    }
    Write-Host 'OK: Maven instaló DtosCompartidos y su POM.'
}
catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    Pop-Location
}

$powerShellName = if ($PSVersionTable.PSEdition -eq 'Core') {
    if ([Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT) { 'pwsh.exe' } else { 'pwsh' }
} else { 'powershell.exe' }
$powerShellPath = Join-Path $PSHOME $powerShellName
if (-not (Test-Path $powerShellPath)) {
    $powerShellPath = (Get-Command $powerShellName -ErrorAction Stop).Source
}
$startedCount = 0
$launchedServices = @()
foreach ($item in $services) {
    if (Test-TcpPort -HostName 'localhost' -Port $item.Port) {
        $message = "ERROR: puerto $($item.Port) ($($item.Name)) ya está ocupado; no se abrirá un duplicado."
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
        continue
    }

    $arguments = @(
        '-NoExit',
        '-ExecutionPolicy', 'Bypass',
        '-File', ('"{0}"' -f $PSCommandPath),
        '-Service', $item.Name,
        '-RepoRoot', ('"{0}"' -f $root)
    )
    try {
        $process = Start-Process -FilePath $powerShellPath -ArgumentList $arguments -WorkingDirectory $root -PassThru
        $startedCount++
        $launchedServices += [pscustomobject]@{
            Name = $item.Name
            Port = $item.Port
            ProcessId = $process.Id
            StartedAt = Get-Date
        }
        $message = "Terminal $($item.Name) abierta (PID $($process.Id)); puerto esperado $($item.Port). La terminal abierta aún no confirma que el servicio esté listo."
        Write-Host $message
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
    catch {
        $message = "ERROR: no se pudo abrir la terminal de $($item.Name): $($_.Exception.Message)"
        Write-Host $message -ForegroundColor Red
        Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
    }
}

$pendingServices = @($launchedServices)
$readinessDeadline = (Get-Date).AddSeconds($ReadinessTimeoutSeconds)
while ($pendingServices.Count -gt 0 -and (Get-Date) -lt $readinessDeadline) {
    foreach ($launchedService in @($pendingServices)) {
        if (Test-TcpPort -HostName 'localhost' -Port $launchedService.Port) {
            $elapsedSeconds = [math]::Round(((Get-Date) - $launchedService.StartedAt).TotalSeconds, 1)
            $message = "LISTO (TCP): $($launchedService.Name) acepta conexiones en localhost:$($launchedService.Port) tras $elapsedSeconds s. Esto no sustituye un health check ni garantiza dependencias funcionales."
            Write-Host $message
            Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
            $pendingServices = @($pendingServices | Where-Object { $_.Name -ne $launchedService.Name })
        }
    }

    if ($pendingServices.Count -gt 0) {
        Start-Sleep -Seconds 1
    }
}

foreach ($timedOutService in $pendingServices) {
    $message = "TIMEOUT: no se detectó listener TCP para $($timedOutService.Name) en localhost:$($timedOutService.Port) dentro de $ReadinessTimeoutSeconds s. Revisa la terminal abierta y logs\dev-start\$($timedOutService.Name).log."
    Write-Host $message -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $message"
}

Write-Host "Terminales abiertas: $startedCount de $($services.Count); listeners TCP detectados: $($launchedServices.Count - $pendingServices.Count). Logs individuales: $logDirectory"
Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Terminales abiertas: $startedCount de $($services.Count); listeners TCP detectados: $($launchedServices.Count - $pendingServices.Count)."

if ($startedCount -ne $services.Count -or $pendingServices.Count -gt 0) {
    Write-Host 'ERROR: inicio local incompleto. Revisa los avisos de puertos, las terminales y sus logs; no se declara listo ningún servicio sin listener TCP.' -ForegroundColor Red
    Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] ERROR: inicio local incompleto."
    exit 1
}

Write-Host "Los $($services.Count) puertos locales aceptan conexiones TCP. Esto confirma listener de red, no salud HTTP ni integración completa."
Add-Content -Path $launcherLogPath -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Los $($services.Count) puertos locales aceptan conexiones TCP."
exit 0
