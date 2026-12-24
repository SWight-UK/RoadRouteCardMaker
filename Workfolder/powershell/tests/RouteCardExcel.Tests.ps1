#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0' }, ImportExcel

BeforeAll {
    Import-Module (Join-Path $PSScriptRoot '..\RouteCardExcel.psm1') -Force
    $script:Sample = Join-Path $PSScriptRoot '..\..\schema\sample-route-card.json'
    $script:Out = Join-Path $TestDrive 'card.xlsx'
    New-RouteCardXlsx -Path $script:Sample -OutputPath $script:Out | Out-Null
}

Describe 'New-RouteCardXlsx' {
    BeforeAll { $pkg = Open-ExcelPackage -Path $script:Out; $ws = $pkg.Workbook.Worksheets['Route Card'] }
    AfterAll { Close-ExcelPackage $pkg -NoSave }

    It 'writes the instruction block' {
        $ws.Cells['A4'].Text | Should -Be '1. Move From'
        $ws.Cells['C4'].Text | Should -Be 'Tidworth'
        $ws.Cells['A6'].Text | Should -Be '3. Time/Date at Start Point'
        $ws.Cells['C6'].Text | Should -Be '0800 12/10/2026'
        $ws.Cells['A10'].Text | Should -Be '7. Packet Intervals'
        $ws.Cells['A11'].Text | Should -Be '8. Vehicle Distances'
        $ws.Cells['C12'].Text | Should -Be '100 m'
        $ws.Cells['C15'].Text | Should -Be '50 m'
        $ws.Cells['E5'].Text | Should -Be '10. Lights'
        $ws.Cells['E9'].Text | Should -Be '14. Convoy Flags'
        $ws.Cells['F12'].Text | Should -Be 'Yellow Flag'
        $ws.Cells['E13'].Text | Should -Be '15. Contact Telephone'
        $ws.Cells['E15'].Text.Trim() | Should -Be 'TP Comd'
        $ws.Cells['E16'].Text | Should -Be '16. Critical Points'
        $ws.Cells['F16'].Text | Should -Match 'Height limit'
    }

    It 'writes the route details table with lettered columns' {
        ($ws.Cells['A22:H22'] | ForEach-Object Text) -join '|' | Should -Be 'Ser|From|To|Route|Dir|Distance|Total Distance|Total Time'
        ($ws.Cells['A23:H23'] | ForEach-Object Text) -join '' | Should -Be '(a)(b)(c)(d)(e)(f)(g)(h)'
        $ws.Cells['A24'].Value | Should -Be 1
        $ws.Cells['D26'].Text | Should -Be 'Weyhill Road → Western Avenue'
        $ws.Cells['G26'].Text | Should -Be '16.3 km'
        $ws.Cells['H26'].Text | Should -Be '00:24'
        $ws.Cells['A27'].Text | Should -BeNullOrEmpty
    }

    It 'adds supporting sheets and print setup' {
        $pkg.Workbook.Worksheets.Name | Should -Contain 'Waypoints'
        $pkg.Workbook.Worksheets.Name | Should -Contain 'Restrictions'
        $pkg.Workbook.Worksheets[1].Name | Should -Be 'Route Card'
        $ws.PrinterSettings.Orientation | Should -Be 'Landscape'
    }

    It 'refuses to overwrite without -Force' {
        { New-RouteCardXlsx -Path $script:Sample -OutputPath $script:Out } | Should -Throw '*-Force*'
        { New-RouteCardXlsx -Path $script:Sample -OutputPath $script:Out -Force } | Should -Not -Throw
    }
}

Describe 'ConvertFrom-RouteCardXlsx' {
    It 'round-trips the card back to JSON' {
        $card = ConvertFrom-RouteCardXlsx -Path $script:Out | ConvertFrom-Json
        $orig = Get-Content $script:Sample -Raw | ConvertFrom-Json
        $card.schemaVersion | Should -Be 2
        $card.instructions.movTo | Should -Be $orig.instructions.movTo
        $card.instructions.timeDateSp | Should -Be $orig.instructions.timeDateSp
        $card.instructions.convoyFlagRear | Should -Be 'Green Flag'
        $card.instructions.contactTelTpComd | Should -Be $orig.instructions.contactTelTpComd
        $card.instructions.criticalPts | Should -Be ($orig.instructions.criticalPts -replace "`r", '')
        $card.serials.Count | Should -Be 3
        $card.serials[2].route | Should -Be $orig.serials[2].route
        $card.serials[0].ser | Should -Be 1
        $card.waypoints.Count | Should -Be 2
        $card.waypoints[1].name | Should -Be 'Andover'
    }

    It 'round-trips journey details without evaluating them as formulas' {
        $card = Get-Content $script:Sample -Raw | ConvertFrom-Json
        $card | Add-Member -NotePropertyName basicDetails -NotePropertyValue ([pscustomobject]@{
            driver = '=literal'; truck = 'T1'; route = 'Delivery'; stops = 'First, second'; date = '2026-10-12'
        })
        $json = Join-Path $TestDrive 'basic.json'
        $card | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $json -Encoding UTF8
        $xlsx = New-RouteCardXlsx -Path $json -OutputPath (Join-Path $TestDrive 'basic.xlsx')
        $pkg = Open-ExcelPackage -Path $xlsx.FullName
        try {
            $pkg.Workbook.Worksheets['Basic Details'].Cells['B2'].Formula | Should -BeNullOrEmpty
        }
        finally { Close-ExcelPackage $pkg -NoSave }
        $restored = ConvertFrom-RouteCardXlsx -Path $xlsx.FullName | ConvertFrom-Json
        $restored.basicDetails.driver | Should -Be '=literal'
        $restored.basicDetails.truck | Should -Be 'T1'
        $restored.basicDetails.stops | Should -Be 'First, second'
        $restored.basicDetails.date | Should -Be '2026-10-12'
    }
}

Describe 'Civilian and military workbooks' {
    It 'prints civilian details while retaining hidden instructions and edited values' {
        $card = Get-Content $script:Sample -Raw | ConvertFrom-Json
        $card | Add-Member -NotePropertyName mode -NotePropertyValue 'civilian'
        $card | Add-Member -NotePropertyName basicDetails -NotePropertyValue ([pscustomobject]@{
            driver = '=literal'; truck = 'T1'; route = 'Delivery'; stops = 'First, second'; date = '2026-10-12'
        })
        $card.instructions.timeBetweenPackets = 'private packet interval'
        $card.instructions.contactTelSqnOps = '=hidden'
        $json = Join-Path $TestDrive 'civilian.json'
        $card | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $json -Encoding UTF8
        $xlsx = New-RouteCardXlsx -Path $json -OutputPath (Join-Path $TestDrive 'civilian.xlsx')
        $pkg = Open-ExcelPackage -Path $xlsx.FullName
        try {
            $ws = $pkg.Workbook.Worksheets['Route Card']
            $ws.Cells['A3'].Text | Should -Be 'JOURNEY DETAILS'
            $ws.Cells['C4'].Value | Should -Be '=literal'
            $ws.Cells['C4'].Formula | Should -BeNullOrEmpty
            $ws.Cells['C10'].Text | Should -Be $card.serials[0].from
            $ws.Cells['C11'].Text | Should -Be $card.serials[-1].to
            $printed = ($ws.Cells['A1:H19'] | ForEach-Object Text) -join '|'
            $printed | Should -Not -Match 'Packet Intervals|Convoy Flags|Sqn Ops|private packet interval|=hidden'
            $planner = $pkg.Workbook.Worksheets['Planner Data']
            $hiddenRow = (3..$planner.Dimension.End.Row | Where-Object { $planner.Cells.Item($_, 1).Text -eq 'instruction.contactTelSqnOps' })[0]
            $planner.Cells.Item($hiddenRow, 2).Value | Should -Be '=hidden'
            $planner.Cells.Item($hiddenRow, 2).Formula | Should -BeNullOrEmpty
            $ws.Cells['C4'].Value = 'Edited driver'
            $ws.Cells['C8'].Value = 'Edited start'
            $ws.Cells['F6'].Value = 'Edited important notes'
        }
        finally { Close-ExcelPackage $pkg }
        $restored = ConvertFrom-RouteCardXlsx -Path $xlsx.FullName | ConvertFrom-Json
        $restored.mode | Should -Be 'civilian'
        $restored.basicDetails.driver | Should -Be 'Edited driver'
        $restored.basicDetails.stops | Should -Be 'First, second'
        $restored.instructions.movFrom | Should -Be 'Edited start'
        $restored.instructions.criticalPts | Should -Be 'Edited important notes'
        $restored.instructions.timeBetweenPackets | Should -Be 'private packet interval'
        $restored.instructions.contactTelSqnOps | Should -Be '=hidden'
        $restored.serials.Count | Should -Be 3
    }

    It 'retains civilian details and military mode when the military card is edited' {
        $card = Get-Content $script:Sample -Raw | ConvertFrom-Json
        $card | Add-Member -NotePropertyName mode -NotePropertyValue 'military'
        $card | Add-Member -NotePropertyName basicDetails -NotePropertyValue ([pscustomobject]@{
            driver = 'Alex'; truck = 'T1'; route = 'Delivery'; stops = 'Stop'; date = '2026-10-12'
        })
        $json = Join-Path $TestDrive 'military.json'
        $card | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $json -Encoding UTF8
        $xlsx = New-RouteCardXlsx -Path $json -OutputPath (Join-Path $TestDrive 'military.xlsx')
        $pkg = Open-ExcelPackage -Path $xlsx.FullName
        try {
            $ws = $pkg.Workbook.Worksheets['Route Card']
            $ws.Cells['A3'].Text | Should -Be 'INSTRUCTIONS'
            $ws.Cells['E9'].Text | Should -Be '14. Convoy Flags'
            $ws.Cells['C10'].Value = 'Edited interval'
        }
        finally { Close-ExcelPackage $pkg }
        $restored = ConvertFrom-RouteCardXlsx -Path $xlsx.FullName | ConvertFrom-Json
        $restored.mode | Should -Be 'military'
        $restored.instructions.timeBetweenPackets | Should -Be 'Edited interval'
        $restored.basicDetails.driver | Should -Be 'Alex'
    }
}

Describe 'Schema version 1 cards' {
    It 'migrates old instruction keys and fills missing defaults' {
        $v1 = [ordered]@{
            schemaVersion = 1
            instructions  = [ordered]@{
                movFrom = 'A'; date = '2026-10-12'; timePastSp = '0800'
                distBetweenVehsDay = '120 m'; distBetweenVehsNight = '60 m'; convoyFlags = 'Blue front'; contactTel = '01234'
            }
            serials       = @()
        }
        $json = Join-Path $TestDrive 'v1.json'
        $v1 | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $json -Encoding UTF8
        $xlsx = New-RouteCardXlsx -Path $json -OutputPath (Join-Path $TestDrive 'v1.xlsx')
        $card = ConvertFrom-RouteCardXlsx -Path $xlsx.FullName | ConvertFrom-Json
        $card.instructions.timeDateSp | Should -Be '0800 12/10/2026'
        $card.instructions.vehDistDayARoads | Should -Be '120 m'
        $card.instructions.vehDistNightMway | Should -Be '60 m'
        $card.instructions.convoyFlagFront | Should -Be 'Blue front'
        $card.instructions.convoyFlagRear | Should -BeNullOrEmpty
        $card.instructions.contactTelSqnOps | Should -Be '01234'
        $card.instructions.lts | Should -Be 'Dipped'
        $card.instructions.tfc | Should -Be 'Varying'
    }
}

Describe 'Start Point / Release Point' {
    It 'fills blank SP and Rel Pt from the first From and last To grid refs' {
        $orig = Get-Content $script:Sample -Raw | ConvertFrom-Json
        $orig.instructions.sp = ''
        $orig.instructions.relPt = ''
        $orig.serials[0].from = 'Gate - SP 863 422'
        $json = Join-Path $TestDrive 'auto.json'
        $orig | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $json -Encoding UTF8
        $xlsx = New-RouteCardXlsx -Path $json -OutputPath (Join-Path $TestDrive 'auto.xlsx')
        $pkg = Open-ExcelPackage -Path $xlsx.FullName
        try {
            $ws = $pkg.Workbook.Worksheets['Route Card']
            $ws.Cells['C7'].Text | Should -Be 'SP 863 422'
            $ws.Cells['C8'].Text | Should -Be (([regex]'[A-Z]{2} \d+ \d+').Match($orig.serials[-1].to).Value)
            $ws.Cells['C8'].Text | Should -Not -BeNullOrEmpty
        }
        finally { Close-ExcelPackage $pkg -NoSave }
    }
}
