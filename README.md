# RoadRouteCardMaker

A small collection of tools for creating and printing truck route cards.

## Available implementations

| Implementation | Location | Status |
| --- | --- | --- |
| React web app | [`Workfolder/web-app-react`](Workfolder/web-app-react) | Available |
| Python command-line tool | [`Workfolder/cli-tool-python`](Workfolder/cli-tool-python) | Available |
| Spreadsheet template | [`Workfolder/spreadsheet-template`](Workfolder/spreadsheet-template) | Available |
| Electron desktop app | [`Workfolder/desktop-app-electron`](Workfolder/desktop-app-electron) | Planned |

## React web app

Requires Node.js and npm.

```powershell
cd Workfolder/web-app-react
npm install
npm start
```

For a production build:

```powershell
npm run build
npm test -- --watchAll=false
```

## Python command-line tool

Requires Python 3.

```powershell
cd Workfolder/cli-tool-python
python route_card.py
```

The script does not require third-party packages.

## Spreadsheet template

Open [`Workfolder/spreadsheet-template/RouteCardTemplate.xlsx`](Workfolder/spreadsheet-template/RouteCardTemplate.xlsx) in Microsoft Excel or import it into a spreadsheet application.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
