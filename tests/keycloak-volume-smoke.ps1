$ErrorActionPreference = 'Stop'
$id = [guid]::NewGuid().ToString('N')
$source = "dacs-migration-source-$id"
$helper = "dacs-migration-helper-$id"
$volumes = @("dacs-migration-volume-$id", "dacs-recovery-volume-$id")
$imageTestContainer = "dacs-image-test-$id"
$fixture = Join-Path $PSScriptRoot ".migration-test-$id"
$sourceCreated = $false
$helperCreated = $false
$createdVolumes = @()
$imageTestCreated = $false
$fixtureCreated = $false
$originalImage = [Environment]::GetEnvironmentVariable('KEYCLOAK_IMAGE', 'Process')
$originalContainer = [Environment]::GetEnvironmentVariable('TEST_IMAGE_CONTAINER', 'Process')

function Invoke-Docker {
    $result = & docker @args
    if ($LASTEXITCODE -ne 0) { throw "Docker falló (código $LASTEXITCODE): $($args -join ' ')" }
    return $result
}

try {
    New-Item -ItemType Directory -Path $fixture | Out-Null
    $fixtureCreated = $true
    $imageId = Invoke-Docker image inspect alpine:3.22 --format '{{.Id}}'
    Invoke-Docker create --name $source alpine:3.22 sh -c 'mkdir -p /opt/keycloak/data/h2; echo synthetic-db > /opt/keycloak/data/h2/keycloakdb.mv.db' | Out-Null
    $sourceCreated = $true
    Invoke-Docker start -a $source | Out-Null
    Invoke-Docker cp "${source}:/opt/keycloak/data/h2" (Join-Path $fixture 'h2') | Out-Null
    $backupHash = (Get-FileHash (Join-Path $fixture 'h2\keycloakdb.mv.db')).Hash
    foreach ($volume in $volumes) {
        $previousPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { & docker volume inspect $volume 2>$null | Out-Null }
        finally { $ErrorActionPreference = $previousPreference }
        if ($LASTEXITCODE -eq 0) { throw "El volumen $volume ya existe." }
        Invoke-Docker volume create $volume | Out-Null
        $createdVolumes += $volume
        Invoke-Docker create --name $helper --mount "type=volume,source=$volume,target=/dest" alpine:3.22 sleep 3600 | Out-Null
        $helperCreated = $true
        Invoke-Docker start $helper | Out-Null
        $contents = Invoke-Docker exec $helper ls -A /dest
        if ($contents) { throw 'El volumen no está vacío.' }
        Invoke-Docker cp (Join-Path $fixture 'h2\.') "${helper}:/dest" | Out-Null
        Invoke-Docker exec $helper chown -R 1000:0 /dest | Out-Null
        $check = Join-Path $fixture "$volume.mv.db"
        Invoke-Docker cp "${helper}:/dest/keycloakdb.mv.db" $check | Out-Null
        $ownership = Invoke-Docker exec $helper stat -c '%u:%g' /dest/keycloakdb.mv.db
        if ((Get-FileHash $check).Hash -ne $backupHash -or $ownership -ne '1000:0') {
            throw 'El contenido o propietario de la copia no coincide.'
        }
        Invoke-Docker rm -f $helper | Out-Null
        $helperCreated = $false
    }
    $env:KEYCLOAK_IMAGE = $imageId
    $compose = Join-Path $fixture 'compose.yml'
    @'
services:
  simulated:
    image: ${KEYCLOAK_IMAGE}
    container_name: ${TEST_IMAGE_CONTAINER}
    network_mode: none
    command: sleep 3600
'@ | Set-Content -Encoding UTF8 $compose
    $env:TEST_IMAGE_CONTAINER = $imageTestContainer
    $project = "dacs-image-test-$id"
    Invoke-Docker compose -p $project -f $compose up -d --pull never | Out-Null
    $imageTestCreated = $true
    $runningImage = Invoke-Docker inspect $imageTestContainer --format '{{.Image}}'
    if ($runningImage -ne $imageId) { throw 'Compose no usó el ID exacto de imagen.' }
    Write-Host 'OK: migración y restauración sintéticas; Compose usa el ID exacto de imagen.'
}
finally {
    [Environment]::SetEnvironmentVariable('KEYCLOAK_IMAGE', $originalImage, 'Process')
    [Environment]::SetEnvironmentVariable('TEST_IMAGE_CONTAINER', $originalContainer, 'Process')
    if ($imageTestCreated) { & docker rm -f $imageTestContainer | Out-Null }
    if ($helperCreated) { & docker rm -f $helper | Out-Null }
    if ($sourceCreated) { & docker rm -f $source | Out-Null }
    foreach ($volume in $createdVolumes) { & docker volume rm $volume | Out-Null }
    if ($fixtureCreated) { Remove-Item -Recurse -Force $fixture }
}
