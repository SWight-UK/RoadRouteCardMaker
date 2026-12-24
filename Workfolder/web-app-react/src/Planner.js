import React, { useEffect, useMemo, useRef, useState } from 'react';
import './Planner.css';
import MapPanel from './components/MapPanel';
import WaypointList from './components/WaypointList';
import SettingsPanel from './components/SettingsPanel';
import InstructionsForm from './components/InstructionsForm';
import RouteDetailsEditor from './components/RouteDetailsEditor';
import RouteCardPrint from './components/RouteCardPrint';
import Splitter from './components/Splitter';
import GpxExportPanel from './components/GpxExportPanel';
import CivilianDetails from './components/CivilianDetails';
import { mergeCriticalPoints, newRouteCard, splitCriticalPoints } from './model/routeCard';
import { getRoute } from './routing/routers';
import { reverseGeocode } from './routing/geocode';
import { addBlankSerial, buildSerials, derivedStartRelease, editSerial, mergeWithNext, recompute, removeSerial, resolveInstructions, setCheckpoint, splitSerial } from './card/serials';
import { criticalPointsText, fetchRestrictions, OVERPASS_URLS } from './restrictions/overpass';
import { downloadCard } from './io/cardJson';
import { loadPlannerDraft, parsePlannerCard, PLANNER_DRAFT_KEY } from './io/plannerDraft';

const ORS_KEY_STORAGE = 'routecard.orsApiKey';
const LAYOUT_STORAGE = 'routecard.layout';
const DEFAULT_LAYOUT = { sideWidth: 340, mapHeight: 560 };

function loadPreferences() {
    try {
        const layout = JSON.parse(window.localStorage.getItem(LAYOUT_STORAGE) || '{}');
        if (!layout || typeof layout !== 'object' ||
            (layout.sideWidth !== undefined && !Number.isFinite(layout.sideWidth)) ||
            (layout.mapHeight !== undefined && !Number.isFinite(layout.mapHeight))) {
            throw new Error('Invalid layout');
        }
        return {
            layout: {
                sideWidth: Math.max(240, Math.min(900, layout.sideWidth ?? DEFAULT_LAYOUT.sideWidth)),
                mapHeight: Math.max(250, Math.min(1600, layout.mapHeight ?? DEFAULT_LAYOUT.mapHeight))
            },
            apiKey: window.localStorage.getItem(ORS_KEY_STORAGE) || '',
            error: ''
        };
    } catch (error) {
        return { layout: DEFAULT_LAYOUT, apiKey: '', error: 'Saved planner preferences could not be read.' };
    }
}

const routeRequestKey = card => JSON.stringify({
    points: card.waypoints.map(({ lat, lon }) => [lat, lon]),
    vehicle: card.vehicle,
    engine: card.settings.engine,
    url: card.settings.engineUrls[card.settings.engine]
});

export default function App() {
    const [initial] = useState(loadPlannerDraft);
    const [preferences] = useState(loadPreferences);
    const [card, setCard] = useState(initial.card);
    const [storageBlocked, setStorageBlocked] = useState(initial.blocked);
    const [storageError, setStorageError] = useState(initial.error);
    const [preferenceError, setPreferenceError] = useState(preferences.error);
    const [route, setRoute] = useState(null);
    const [apiKey, setApiKeyState] = useState(preferences.apiKey);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [showGpx, setShowGpx] = useState(false);
    const fileInput = useRef(null);
    const [layout, setLayoutState] = useState(preferences.layout);
    const cardRef = useRef(card);
    cardRef.current = card;

    useEffect(() => {
        if (storageBlocked) return;
        try {
            window.localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
            setStorageError('');
        } catch (err) {
            setStorageError('The planner draft could not be saved. Changes may be lost on reload.');
        }
    }, [card, storageBlocked]);

    useEffect(() => {
        const handleStorage = event => {
            if (event.key === PLANNER_DRAFT_KEY || event.key === null) {
                setStorageBlocked(true);
                setStorageError('The planner draft changed in another tab. Export this card to JSON before reloading; autosave is paused.');
            }
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    const setLayout = patch => {
        const next = { ...layout, ...patch };
        setLayoutState(next);
        try {
            window.localStorage.setItem(LAYOUT_STORAGE, JSON.stringify(next));
            setPreferenceError('');
        } catch (err) {
            setPreferenceError('The layout could not be saved in this browser.');
        }
    };

    const update = patch => setCard(c => ({ ...c, ...patch }));
    const setApiKey = k => {
        setApiKeyState(k);
        try {
            window.localStorage.setItem(ORS_KEY_STORAGE, k);
            setPreferenceError('');
        } catch (err) {
            setPreferenceError('The API key could not be saved in this browser.');
        }
    };

    const serials = useMemo(
        () => recompute(card.serials, card.settings, card.instructions),
        [card.serials, card.settings, card.instructions]
    );
    const routeStale = route && route.key !== routeRequestKey(card);
    const requiresReplan = !!routeStale || (!route && card.waypoints.length > 0);

    const replaceCard = next => {
        if (busy) {
            setError('Wait for the current request to finish before replacing the card.');
            return false;
        }
        if (storageBlocked) {
            setStorageError('The saved planner draft is protected. Use New card to discard it before replacing it.');
            return false;
        }
        if (!window.confirm('Replace the current planner card? Export JSON first if you need a backup.')) return false;
        setCard(next);
        setRoute(null);
        setError('');
        setInfo('Card loaded. Review it before planning or exporting.');
        return true;
    };

    const newCard = () => {
        if (busy) return;
        if (!window.confirm('Clear the current planner card and its saved planner draft?')) return;
        try {
            window.localStorage.removeItem(PLANNER_DRAFT_KEY);
        } catch (err) {
            setStorageBlocked(true);
            setStorageError('The planner draft could not be cleared. The current card has not been cleared.');
            return;
        }
        setCard(newRouteCard());
        setRoute(null);
        setStorageBlocked(false);
        setStorageError('');
        setError('');
        setInfo('');
    };

    const addWaypoint = async wp => {
        setCard(c => ({ ...c, waypoints: [...c.waypoints, { name: '', ...wp }] }));
        if (!wp.name) {
            try {
                const name = await reverseGeocode(wp.lat, wp.lon);
                const same = w => w.lat === wp.lat && w.lon === wp.lon && !w.name;
                if (name) setCard(c => ({ ...c, waypoints: c.waypoints.map(w => (same(w) ? { ...w, name } : w)) }));
            } catch (err) {
                setInfo('The waypoint was added, but its place name could not be looked up.');
            }
        }
    };
    const moveWaypoint = (i, pos) => setCard(c => ({ ...c, waypoints: c.waypoints.map((w, k) => (k === i ? { ...w, ...pos } : w)) }));

    const planRoute = async () => {
        if (card.serials.length && !window.confirm('Planning replaces the current route details. Export JSON first if you need a backup. Continue?')) return;
        setError(''); setInfo(''); setBusy('Routing…');
        const requestKey = routeRequestKey(card);
        const cardSnapshot = JSON.stringify(card);
        try {
            const r = await getRoute(card.settings.engine, card.waypoints, card.vehicle, card.settings, apiKey);
            if (JSON.stringify(cardRef.current) !== cardSnapshot) {
                throw new Error('The card changed during planning. Plan the route again.');
            }
            const nextSerials = buildSerials(r, card.waypoints, card.settings);
            r.key = requestKey;
            setRoute(r);
            setCard(c => ({
                ...c,
                serials: nextSerials,
                restrictions: [],
                instructions: {
                    ...c.instructions,
                    movFrom: c.instructions.movFrom || c.waypoints[0].name || '',
                    movTo: c.instructions.movTo || c.waypoints[c.waypoints.length - 1].name || '',
                    criticalPts: mergeCriticalPoints(splitCriticalPoints(c.instructions.criticalPts).notes, '')
                },
            }));
            if (!r.truckAware) setInfo('Routed with a car profile - truck restrictions were NOT considered.');
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy('');
        }
    };

    const rebuildSerials = settings => {
        const reshape = settings.serialMode !== card.settings.serialMode
            || (settings.serialMode === 'junction' && settings.bendToleranceM !== card.settings.bendToleranceM);
        const hasEdits = card.serials.some(serial =>
            Object.values(serial.overrides || {}).some(Boolean) || serial.fromCp || serial.toCp);
        if (route && !routeStale && reshape && hasEdits &&
            !window.confirm('Rebuilding serials will replace edited route details and checkpoint names. Continue?')) return;
        setCard(c => {
            return { ...c, settings, serials: route && !routeStale && reshape ? buildSerials(route, c.waypoints, settings) : c.serials };
        });
    };

    const checkRestrictions = async () => {
        if (!route || routeStale) return;
        setError(''); setInfo(''); setBusy('Querying OSM for restrictions…');
        const cardSnapshot = JSON.stringify(card);
        try {
            const restrictions = await fetchRestrictions(route.geometry, card.vehicle, {
                bufferM: card.settings.restrictionBufferMetres,
                urls: [card.settings.overpassUrl, ...OVERPASS_URLS],
                onProgress: ({ section, sections, attempt, host }) => setBusy(
                    `Querying OSM for restrictions - section ${section}/${sections} via ${host}${attempt > 1 ? ` (retry round ${attempt})` : ''}…`),
            });
            if (JSON.stringify(cardRef.current) !== cardSnapshot) {
                throw new Error('The card changed during the restriction check. Check the route again.');
            }
            const conflicts = restrictions.filter(r => r.conflict).length;
            const onRoute = restrictions.filter(r => r.onRoute).length;
            setCard(c => ({
                ...c,
                restrictions,
                instructions: { ...c.instructions, criticalPts: mergeCriticalPoints(splitCriticalPoints(c.instructions.criticalPts).notes, criticalPointsText(restrictions)) },
            }));
            setInfo(`${restrictions.length} restriction(s) found: ${onRoute} on route, ${conflicts} conflicting with the vehicle profile.`);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy('');
        }
    };

    const importFile = async e => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
            if (replaceCard(parsePlannerCard(await file.text()))) setInfo(`Loaded ${file.name}. Review it before use.`);
        } catch (err) {
            setError(err.message);
        }
    };

    const setSerials = fn => setCard(c => ({ ...c, serials: fn(c.serials) }));

    return (
        <div className="App">
            <header className="no-print">
                <h1>Road Movement Route Card Maker</h1>
                <label className="mode-selector">Card mode
                    <select value={card.mode} onChange={event => update({ mode: event.target.value })}>
                        <option value="civilian">Civilian</option>
                        <option value="military">Advanced / military</option>
                    </select>
                </label>
                <p><a href="#usage-guide">How to use this planner</a></p>
                <p className="warning">Map tiles, place searches, routing and restriction checks use external services.
                    Those providers receive relevant locations and, when routing, vehicle details. Use fictional or non-sensitive data.
                    Independently verify the route, vehicle limits and current road conditions.</p>
                {storageError && <div className="error" role="alert">{storageError}</div>}
                {preferenceError && <div className="warning" role="alert">{preferenceError}</div>}
                <div className="toolbar">
                    <button type="button" onClick={planRoute} disabled={!!busy || card.waypoints.length < 2}>Plan route</button>
                    <button type="button" onClick={checkRestrictions} disabled={!!busy || !route || requiresReplan}>Check HGV restrictions</button>
                    <button type="button" onClick={() => window.print()}>Print / PDF</button>
                    <button type="button" onClick={() => downloadCard({ ...card, serials })}>Export JSON</button>
                    <button type="button" onClick={() => setShowGpx(v => !v)} aria-expanded={showGpx && !requiresReplan}
                        disabled={!!busy || requiresReplan}>Export GPX for ATAK</button>
                    <button type="button" onClick={() => fileInput.current.click()} disabled={!!busy}>Import JSON</button>
                    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={importFile} />
                    <button type="button" onClick={newCard} disabled={!!busy}>New card</button>
                </div>
                {busy && <div className="status">{busy}</div>}
                {error && <div className="error" role="alert">{error}</div>}
                {info && <div className="info">{info}</div>}
                {requiresReplan && <div className="warning">The route is not current for these waypoints, vehicle and provider.
                    Plan the route again before checking restrictions or exporting GPX. Existing route and restriction details may be outdated.</div>}
                {showGpx && !requiresReplan && <GpxExportPanel card={card} serials={serials} onClose={() => setShowGpx(false)} />}
            </header>

            <main className="layout no-print" style={{ '--side-width': `${layout.sideWidth}px` }}>
                <section className="map-col">
                    <MapPanel
                        waypoints={card.waypoints}
                        geometry={!requiresReplan ? route?.geometry : null}
                        restrictions={route && !requiresReplan ? card.restrictions : []}
                        onAddWaypoint={addWaypoint}
                        onMoveWaypoint={moveWaypoint}
                        height={layout.mapHeight}
                    />
                    <Splitter
                        axis="y"
                        value={layout.mapHeight}
                        min={250}
                        max={1600}
                        onChange={mapHeight => setLayout({ mapHeight })}
                        onReset={() => setLayout({ mapHeight: DEFAULT_LAYOUT.mapHeight })}
                        title="Drag to resize the map height, double-click to reset"
                    />
                    {route && !requiresReplan && card.restrictions.length > 0 && (
                        <div className="panel">
                            <h3>Restrictions near route</h3>
                            <p className="hint"><span className="dot red" /> conflicts with vehicle <span className="dot orange" /> on route <span className="dot grey" /> nearby / crossing</p>
                            <ul className="restrictions">
                                {card.restrictions.map(r => (
                                    <li key={r.id} className={r.conflict ? 'conflict' : r.onRoute ? 'onroute' : 'near'}>
                                        <a href={r.osmUrl} target="_blank" rel="noreferrer">{r.description}</a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
                <Splitter
                    axis="x"
                    invert
                    value={layout.sideWidth}
                    min={240}
                    max={900}
                    onChange={sideWidth => setLayout({ sideWidth })}
                    onReset={() => setLayout({ sideWidth: DEFAULT_LAYOUT.sideWidth })}
                    title="Drag to resize the side panel, double-click to reset"
                />
                <aside className="side-col">
                    <WaypointList
                        waypoints={card.waypoints}
                        locationFormat={card.settings.locationFormat}
                        onChange={waypoints => update({ waypoints })}
                        onAdd={addWaypoint}
                    />
                    <SettingsPanel
                        settings={card.settings}
                        vehicle={card.vehicle}
                        apiKey={apiKey}
                        onSettings={rebuildSerials}
                        onVehicle={vehicle => update({ vehicle })}
                        onApiKey={setApiKey}
                    />
                </aside>
            </main>

            <div className="no-print">
                {card.mode === 'civilian' ? (
                    <CivilianDetails card={card} serials={serials} onDetails={basicDetails => update({ basicDetails })}
                        onInstructions={instructions => update({ instructions })} />
                ) : (
                    <InstructionsForm instructions={card.instructions} derived={derivedStartRelease(serials)} onChange={instructions => update({ instructions })} />
                )}
                <RouteDetailsEditor
                    serials={serials}
                    onEdit={(i, k, v) => setSerials(s => editSerial(s, i, k, v))}
                    onCheckpoint={(i, k, v) => setSerials(s => setCheckpoint(s, i, k, v))}
                    onMerge={i => setSerials(s => mergeWithNext(s, i))}
                    onSplit={i => setSerials(s => splitSerial(s, i))}
                    onRemove={i => setSerials(s => removeSerial(s, i))}
                    onAdd={() => setSerials(addBlankSerial)}
                    onResetRow={i => setSerials(s => s.map((x, k) => (k === i ? { ...x, overrides: {} } : x)))}
                />
                <h3 className="preview-title">Print preview</h3>
            </div>
            <div className="print-preview-scroll">
                <RouteCardPrint card={{ ...card, instructions: resolveInstructions(card.instructions, serials) }} serials={serials}
                    routeWarning={requiresReplan ? 'Route and restriction details may be outdated. Replan and verify before use.' : ''} />
            </div>
            <section id="usage-guide" className="panel no-print">
                <h3>How to use</h3>
                <ol>
                    <li>Click the map or search to add waypoints, including any stops on the route.</li>
                    <li>Set vehicle dimensions and choose a routing provider, then plan the route and check restrictions.</li>
                    <li>Review the journey details, route table and print preview before printing or exporting.</li>
                </ol>
                <p>Switch modes without losing details. JSON backups retain fields hidden by the current mode; they are not privacy-filtered.</p>
                <p>Drafts are saved in this browser when storage is available and are not backups. Export JSON to keep a copy.</p>
            </section>
        </div>
    );
}
