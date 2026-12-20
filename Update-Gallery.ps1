# Syncs images from parent project folders (Poster, Arts, Maps, Story) into ./assets/
# as crisp web-optimized JPEGs (keeping your original lossless PNGs untouched),
# then regenerates assets-data.js for fast, reliable GitHub Pages deployments.
# Double-click Update-Gallery.bat anytime you add new images or chapters before committing.

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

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

$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
    Where-Object { $_.MimeType -eq "image/jpeg" } |
    Select-Object -First 1

function Save-WebOptimizedImage {
    param(
        [string]$SourcePath,
        [string]$DestPath,
        [int]$MaxDimension = 1920,
        [long]$JpegQuality = 88
    )
    $srcImg = [System.Drawing.Image]::FromFile($SourcePath)
    try {
        $w = $srcImg.Width
        $h = $srcImg.Height
        $scale = 1.0
        if ($w -gt $MaxDimension -or $h -gt $MaxDimension) {
            $scale = [Math]::Min($MaxDimension / [double]$w, $MaxDimension / [double]$h)
        }
        $newW = [Math]::Max(1, [int][Math]::Round($w * $scale))
        $newH = [Math]::Max(1, [int][Math]::Round($h * $scale))

        $bmp = New-Object System.Drawing.Bitmap($newW, $newH)
        try {
            $g = [System.Drawing.Graphics]::FromImage($bmp)
            try {
                $g.Clear([System.Drawing.Color]::FromArgb(12, 9, 7))
                $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                $g.InterpolationMode  = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.SmoothingMode      = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                $g.PixelOffsetMode    = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $g.DrawImage($srcImg, 0, 0, $newW, $newH)
            } finally {
                $g.Dispose()
            }

            $encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
            $encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
                [System.Drawing.Imaging.Encoder]::Quality,
                $JpegQuality
            )
            $bmp.Save($DestPath, $jpegCodec, $encParams)
            $encParams.Dispose()
        } finally {
            $bmp.Dispose()
        }
    } finally {
        $srcImg.Dispose()
    }
    # Match timestamp so unchanged images are skipped on future runs
    $srcTime = (Get-Item $SourcePath).LastWriteTimeUtc
    (Get-Item $DestPath).LastWriteTimeUtc = $srcTime
}

function Sync-FolderOptimized {
    param(
        [string]$SourceDir,
        [string]$DestDir,
        [int]$MaxDimension = 1920,
        [long]$JpegQuality = 88,
        [string[]]$ExcludeBaseNames = @()
    )
    if (-not (Test-Path $SourceDir)) { return 0 }
    if (-not (Test-Path $DestDir)) {
        New-Item -ItemType Directory -Path $DestDir -Force | Out-Null
    }
    $processed = 0
    $expectedTargets = @{}

    $files = Get-ChildItem -Path $SourceDir -Recurse -File |
        Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() }

    foreach ($file in $files) {
        $baseLower = [System.IO.Path]::GetFileNameWithoutExtension($file.Name).ToLowerInvariant()
        if ($ExcludeBaseNames -contains $baseLower) {
            continue
        }

        $relDir = $file.DirectoryName.Substring($SourceDir.Length).TrimStart('\', '/')
        $targetDir = if ($relDir) { Join-Path $DestDir $relDir } else { $DestDir }
        if (-not (Test-Path $targetDir)) {
            New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
        }

        $outName = "$([System.IO.Path]::GetFileNameWithoutExtension($file.Name)).jpg"
        $target = Join-Path $targetDir $outName
        $expectedTargets[$target.ToLowerInvariant()] = $true

        $needsBuild = $true
        if (Test-Path $target) {
            $existing = Get-Item $target
            if ($existing.LastWriteTimeUtc -eq $file.LastWriteTimeUtc -and $existing.Length -gt 0) {
                $needsBuild = $false
            }
        }
        if ($needsBuild) {
            Save-WebOptimizedImage -SourcePath $file.FullName -DestPath $target -MaxDimension $MaxDimension -JpegQuality $JpegQuality
            $processed++
        }
    }

    # Remove stale/old PNG or removed image copies inside this repo destination folder
    Get-ChildItem -Path $DestDir -Recurse -File |
        Where-Object { $imageExtensions -contains $_.Extension.ToLowerInvariant() } |
        ForEach-Object {
            if (-not $expectedTargets.ContainsKey($_.FullName.ToLowerInvariant())) {
                Remove-Item -Path $_.FullName -Force
            }
        }

    return $processed
}

if ($sourceRoot -and (Test-Path (Join-Path $sourceRoot "Arts"))) {
    Write-Host "Optimizing & syncing web images from $sourceRoot into repo assets/..." -ForegroundColor Cyan
    $c0 = Sync-FolderOptimized -SourceDir (Join-Path $sourceRoot "Poster")          -DestDir (Join-Path $assetsDir "Poster")          -MaxDimension 1920 -JpegQuality 88
    $c1 = Sync-FolderOptimized -SourceDir (Join-Path $sourceRoot "Arts\Characters") -DestDir (Join-Path $assetsDir "Arts\Characters") -MaxDimension 1500 -JpegQuality 88 -ExcludeBaseNames $excludedCharacters
    $c2 = Sync-FolderOptimized -SourceDir (Join-Path $sourceRoot "Arts\Vehicle")    -DestDir (Join-Path $assetsDir "Arts\Vehicle")    -MaxDimension 1920 -JpegQuality 90
    $c3 = Sync-FolderOptimized -SourceDir (Join-Path $sourceRoot "Maps")            -DestDir (Join-Path $assetsDir "Maps")            -MaxDimension 1920 -JpegQuality 90
    $c4 = Sync-FolderOptimized -SourceDir (Join-Path $sourceRoot "Story")           -DestDir (Join-Path $assetsDir "Story")           -MaxDimension 1600 -JpegQuality 86
    Write-Host "  Optimized $($c0 + $c1 + $c2 + $c3 + $c4) image(s)."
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

$totalMB = [math]::Round(((Get-ChildItem -Path $assetsDir -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB), 2)
Write-Host "Updated Project-Two-Souls/assets-data.js successfully!" -ForegroundColor Green
Write-Host "  Posters    : $($posters.Count)"
Write-Host "  Characters : $($characters.Count)"
Write-Host "  Maps       : $($maps.Count)"
Write-Host "  Vehicles   : $($vehicles.Count)"
Write-Host "  Chapters   : $($chapters.Count)"
Write-Host "  Total web assets size: $totalMB MB" -ForegroundColor Yellow
