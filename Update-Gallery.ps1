# Syncs images from parent project folders (Poster, Arts, Maps, Story) into ./assets/
# and regenerates assets-data.js using repo-relative paths for GitHub Pages.
# Double-click Update-Gallery.bat anytime you add new images or chapters before committing.

$ErrorActionPreference = "Stop"

$repoDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$assetsDir = Join-Path $repoDir "assets"
$imageExtensions = @(".png", ".jpg", ".jpeg", ".webp", ".gif")

# Excluded character filenames (kept on disk in source folder, omitted from website)
$excludedCharacters = @(
    "ishita with fancy cloths"
)

# Priority order for featured characters
$characterPriority = @{
    "vikrant" = 1
    "ishita"  = 2
}

$parentWebsite = Split-Path -Parent $repoDir
$sourceRoot = if ($parentWebsite) { Split-Path -Parent $parentWebsite } else { $null }

function Sync-FolderImages {
    param(
        [string]$SourceDir,
        [string]$DestDir
    )
    if (-not (Test-Path $SourceDir)) { return 0 }
    if (-not (Test-Path $DestDir)) {
        New-Item -ItemType Directory -Path $DestDir -Force | Out-Null
    }
    $copied = 0
    $files = Get-ChildItem -Path $SourceDir -Recurse -File |
        Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() }

    foreach ($file in $files) {
        $rel = $file.FullName.Substring($SourceDir.Length).TrimStart('\', '/')
        $target = Join-Path $DestDir $rel
        $targetParent = Split-Path -Parent $target
        if (-not (Test-Path $targetParent)) {
            New-Item -ItemType Directory -Path $targetParent -Force | Out-Null
        }
        $needsCopy = $true
        if (Test-Path $target) {
            $existing = Get-Item $target
            if ($existing.Length -eq $file.Length -and $existing.LastWriteTimeUtc -eq $file.LastWriteTimeUtc) {
                $needsCopy = $false
            }
        }
        if ($needsCopy) {
            Copy-Item -Path $file.FullName -Destination $target -Force
            $copied++
        }
    }
    return $copied
}

if ($sourceRoot -and (Test-Path (Join-Path $sourceRoot "Arts"))) {
    Write-Host "Syncing images from $sourceRoot into repo assets/..." -ForegroundColor Cyan
    $c0 = Sync-FolderImages -SourceDir (Join-Path $sourceRoot "Poster") -DestDir (Join-Path $assetsDir "Poster")
    $c1 = Sync-FolderImages -SourceDir (Join-Path $sourceRoot "Arts")   -DestDir (Join-Path $assetsDir "Arts")
    $c2 = Sync-FolderImages -SourceDir (Join-Path $sourceRoot "Maps")   -DestDir (Join-Path $assetsDir "Maps")
    $c3 = Sync-FolderImages -SourceDir (Join-Path $sourceRoot "Story")  -DestDir (Join-Path $assetsDir "Story")
    Write-Host "  Synced $($c0 + $c1 + $c2 + $c3) new/updated image(s)."
}

# Remove excluded character copy from repo assets so it is not uploaded needlessly
$excludedCopy = Join-Path $assetsDir "Arts\Characters\Ishita with fancy cloths.png"
if (Test-Path $excludedCopy) {
    Remove-Item -Path $excludedCopy -Force
}

function Get-NaturalSortKey {
    param([string]$Text)
    return [regex]::Replace($Text, '\d+', { param($m) $m.Value.PadLeft(10, '0') }).ToLowerInvariant()
}

function Format-DisplayName {
    param([string]$FileName)
    $base = [System.IO.Path]::GetFileNameWithoutExtension($FileName)
    $clean = $base -replace '_', ': '
    $clean = $clean -replace '\s+', ' '
    return $clean.Trim()
}

function Get-ImageEntries {
    param(
        [string]$FolderPath,
        [string]$RelativePrefix
    )
    $items = @()
    if (-not (Test-Path $FolderPath)) {
        return $items
    }
    $files = Get-ChildItem -Path $FolderPath -File |
        Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() } |
        Sort-Object { Get-NaturalSortKey ([System.IO.Path]::GetFileNameWithoutExtension($_.Name)) }

    foreach ($file in $files) {
        $items += [ordered]@{
            name     = Format-DisplayName $file.Name
            fileName = $file.Name
            path     = "$RelativePrefix/$($file.Name)"
        }
    }
    return $items
}

# 0. Posters & Logo
$posters = @(Get-ImageEntries -FolderPath (Join-Path $assetsDir "Poster") -RelativePrefix "assets/Poster")

# 1. Characters (Vikrant first, Ishita second, exclude fancy cloths, then alphabetical)
$rawCharacters = @(Get-ImageEntries -FolderPath (Join-Path $assetsDir "Arts\Characters") -RelativePrefix "assets/Arts/Characters")
$characters = @(
    $rawCharacters |
        Where-Object { $excludedCharacters -notcontains $_.name.ToLowerInvariant() } |
        Sort-Object {
            $key = $_.name.ToLowerInvariant()
            if ($characterPriority.ContainsKey($key)) {
                "0_$($characterPriority[$key].ToString().PadLeft(4, '0'))"
            } else {
                "1_$(Get-NaturalSortKey $_.name)"
            }
        }
)

# 2. Maps
$maps = @(Get-ImageEntries -FolderPath (Join-Path $assetsDir "Maps") -RelativePrefix "assets/Maps")

# 3. Vehicles
$vehicles = @(Get-ImageEntries -FolderPath (Join-Path $assetsDir "Arts\Vehicle") -RelativePrefix "assets/Arts/Vehicle")

# 4. Story Chapters
$chapters = @()
$storyDir = Join-Path $assetsDir "Story"
if (Test-Path $storyDir) {
    $chapterFolders = Get-ChildItem -Path $storyDir -Directory |
        Sort-Object { Get-NaturalSortKey $_.Name }

    foreach ($folder in $chapterFolders) {
        $pages = @(Get-ImageEntries -FolderPath $folder.FullName -RelativePrefix "assets/Story/$($folder.Name)")
        if ($pages.Count -gt 0) {
            $coverPath = if ($pages.Count -gt 1) { $pages[1].path } else { $pages[0].path }
            $chapters += [ordered]@{
                id        = ($folder.Name.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
                title     = $folder.Name
                cover     = $coverPath
                pageCount = $pages.Count
                pages     = $pages
            }
        }
    }
}

$manifest = [ordered]@{
    projectTitle    = "Project 2 Souls"
    projectSubtitle = "Echo of Two Worlds"
    updatedAt       = (Get-Date -Format "yyyy-MM-dd HH:mm")
    posters         = $posters
    characters      = $characters
    maps            = $maps
    vehicles        = $vehicles
    chapters        = $chapters
}

$json = $manifest | ConvertTo-Json -Depth 6
$outputPath = Join-Path $repoDir "assets-data.js"

$jsContent = @"
// Auto-generated by Update-Gallery.ps1 on $($manifest.updatedAt)
// Run Update-Gallery.bat whenever you add new images or story chapters before committing.
window.PROJECT_DATA = $json;
"@

[System.IO.File]::WriteAllText($outputPath, $jsContent, [System.Text.UTF8Encoding]::new($false))
Write-Host "Updated Project-Two-Souls/assets-data.js successfully!" -ForegroundColor Green
Write-Host "  Posters    : $($posters.Count)"
Write-Host "  Characters : $($characters.Count)"
Write-Host "  Maps       : $($maps.Count)"
Write-Host "  Vehicles   : $($vehicles.Count)"
Write-Host "  Chapters   : $($chapters.Count)"
