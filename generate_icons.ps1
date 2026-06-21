# Better YouTube Lyrics - Native Icon Generator

Add-Type -AssemblyName System.Drawing

function Generate-Icon ($size, $path) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    
    # Enable anti-aliasing
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    
    # Create linear gradient brush
    $colorStart = [System.Drawing.Color]::FromArgb(255, 0, 127) # #ff007f
    $colorEnd = [System.Drawing.Color]::FromArgb(0, 240, 255)   # #00f0ff
    $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
    
    # 45 degrees angle gradient
    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush -ArgumentList $rect, $colorStart, $colorEnd, 45.0
    
    # Fill background circle
    $g.FillEllipse($brush, 0, 0, $size, $size)
    
    # Draw lyrics bars (white)
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $s = $size / 100
    
    # To keep it looking nice, we adjust coordinates slightly for small sizes
    if ($size -eq 16) {
        # 16x16 pixel layout
        $g.FillRectangle($whiteBrush, 4, 4, 8, 2)
        $g.FillRectangle($whiteBrush, 4, 7, 6, 2)
        $g.FillRectangle($whiteBrush, 4, 10, 7, 2)
    } else {
        # 48x48 and 128x128 layout
        $g.FillRectangle($whiteBrush, [float](25 * $s), [float](30 * $s), [float](50 * $s), [float](8 * $s))
        $g.FillRectangle($whiteBrush, [float](25 * $s), [float](46 * $s), [float](38 * $s), [float](8 * $s))
        $g.FillRectangle($whiteBrush, [float](25 * $s), [float](62 * $s), [float](45 * $s), [float](8 * $s))
    }
    
    # Save
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    
    # Cleanup
    $whiteBrush.Dispose()
    $brush.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}

$destDir = "d:\code projects\better-youtube-lyrics\extension\icons"
if (-not (Test-Path $destDir)) {
    New-Item -ItemType Directory -Force -Path $destDir
}

Generate-Icon 16 "$destDir\icon16.png"
Generate-Icon 48 "$destDir\icon48.png"
Generate-Icon 128 "$destDir\icon128.png"
Write-Host "Icons generated successfully at $destDir"
