$ErrorActionPreference='Stop'
$bytes=New-Object byte[] 4401
$nodes=New-Object byte[] 96000
$check=New-Object byte[] 96000
$next=0
$previous=$null
function Read-SharedBytes([string]$name,[byte[]]$buffer,[byte[]]$verify) {
    $map=$null
    $reader=$null
    try {
        $map=[IO.MemoryMappedFiles.MemoryMappedFile]::OpenExisting($name,[IO.MemoryMappedFiles.MemoryMappedFileRights]::Read)
        $reader=$map.CreateViewAccessor(0,$buffer.Length,[IO.MemoryMappedFiles.MemoryMappedFileAccess]::Read)
        if ($reader.ReadArray(0,$buffer,0,$buffer.Length) -ne $buffer.Length) { return $false }
        if ($verify) { $null=$reader.ReadArray(0,$verify,0,$verify.Length) }
        return $true
    } catch { return $false }
    finally {
        if($reader){$reader.Dispose()}
        if($map){$map.Dispose()}
    }
}
while ($true) {
    if ((Read-SharedBytes 'Local\SCSTelemetry' $bytes) -and $bytes[0] -ne 0) {
        $now=[DateTime]::UtcNow.Ticks
        if ($now -ge $next) {
            $next=$now+5000000
            $value=''
            if (Read-SharedBytes 'Local\ETS2LARoute' $nodes $check) {
                $value=[Convert]::ToBase64String($nodes)
                if ($value -cne [Convert]::ToBase64String($check)) { $value=$previous }
            }
            if ($previous -cne $value) {
                [Console]::WriteLine('R:'+$value)
                $previous=$value
            }
        }
        [Console]::WriteLine([Convert]::ToBase64String($bytes))
        Start-Sleep -Milliseconds 90
    } else {
        $previous=$null
        $next=0
        Start-Sleep -Milliseconds 700
    }
}
