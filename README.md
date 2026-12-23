# RoadRouteCardMaker

A small collection of tools for creating and printing truck route cards.

The React app includes a usage guide, route-card editor and print preview.
It is a planning aid: independently check grid references, road conditions,
vehicle dimensions, weight limits and other restrictions before travelling.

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
cd Workfolder\web-app-react
npm ci
npm start
```

Enter the journey details, choose miles or kilometres, add route legs and
check the preview. Select **Print / Save as PDF**, then choose an A4 layout
and your printer or the browser's PDF option. Check long cards in print preview.

One draft is saved automatically in the current browser when local storage is
available. It is not a backup and can be removed by browser settings.
**Clear card** asks for confirmation before removing the draft. The app does
not send route details to an application server, although the hosting provider
may log visits. Internet-independent operation is not guaranteed.

For a production build:

```powershell
npm run build
npm test -- --watchAll=false
```

### GitHub Pages

The workflow in [pages.yml](.github/workflows/pages.yml) tests and builds the
React app and deploys it to GitHub Pages on pushes to `main` or a manual run.
In repository **Settings > Pages**, choose **GitHub Actions** as the build and
deployment source. Commit and push the workflow and app changes to `main`,
then inspect the workflow run under **Actions**. Repository permissions,
environment protection or administrative setup may require an owner.

The configured project URL is
`https://swight-uk.github.io/RoadRouteCardMaker/`; the app is not necessarily
published until the workflow succeeds. Its `homepage` setting controls the
asset base path; update it and rebuild if the repository path or hosting
domain changes. GitHub Pages has
[usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
and is not intended for commercial SaaS hosting.

## Python command-line tool

Requires Python 3.

```powershell
cd Workfolder\cli-tool-python
python route_card.py
```

The script does not require third-party packages.

## Spreadsheet template

Open [`Workfolder/spreadsheet-template/RouteCardTemplate.xlsx`](Workfolder/spreadsheet-template/RouteCardTemplate.xlsx) in Microsoft Excel or import it into a spreadsheet application.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
