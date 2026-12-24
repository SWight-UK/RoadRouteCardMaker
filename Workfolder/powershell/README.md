# RouteCardExcel (PowerShell)

Builds a formatted route card `.xlsx` from the JSON exported by the web app, using
[ImportExcel](https://github.com/dfinke/ImportExcel). Excel itself is not required.

## Setup

```powershell
Install-Module ImportExcel -Scope CurrentUser
Import-Module .\RouteCardExcel.psm1
```

## Usage

```powershell
# JSON (from "Export JSON" in the web app) -> xlsx
New-RouteCardXlsx -Path .\my-card.json -OutputPath .\my-card.xlsx -Show

# Overwrite an existing workbook
New-RouteCardXlsx -Path .\my-card.json -OutputPath .\my-card.xlsx -Force

# Edited xlsx -> JSON (re-import into the web app with "Import JSON")
ConvertFrom-RouteCardXlsx -Path .\my-card.xlsx -OutputPath .\my-card.json
```

Try it with `..\schema\sample-route-card.json`.

## Workbook layout

- **Route Card**: civilian journey details or the full military INSTRUCTIONS
  block, according to the JSON card's mode, followed by the ROUTE DETAILS table
  (Ser, From, To, Route, Dir, Distance, Total Distance, Total Time, lettered
  (a)–(h)). A card without a mode uses the legacy military layout. In civilian
  mode the displayed start and destination locations follow the route table;
  edit the route table and regenerate the workbook to update those summaries.
  It prints on A4 landscape, fitted to the page width, with the header rows repeated on each page.
- **Waypoints**, **Restrictions** and **Vehicle**: supporting data. Restrictions that conflict
  with the vehicle are highlighted.
- **Basic Details**: driver, vehicle, route, stops and date entered in the planner.
- **Planner Data**: selected mode and stored instructions, including fields
  not printed in civilian mode. These values remain accessible to anyone
  with the workbook; selecting civilian mode is not a privacy filter.

The Excel round-trip is lossy: the workbook is primarily a formatted route
card, not a complete planner backup. Import reconstructs serials, instructions,
waypoints, basic details and the selected mode, but does not restore all planner settings, vehicle
data, restrictions, live route geometry or checkpoint metadata. Keep the
original JSON as your editable backup. Imported waypoints require replanning.

## Tests

```powershell
Invoke-Pester -Path .\tests -Output Detailed   # Pester 5
```
