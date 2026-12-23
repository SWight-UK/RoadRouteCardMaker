import React, { useEffect, useState } from 'react';
import './App.css';

const STORAGE_KEY = 'road-route-card-draft-v1';
const legFields = ['from', 'to', 'distance', 'direction', 'description'];
const formFields = ['driver', 'truck', 'route', 'stops', 'date'];
const newLeg = () => ({ from: '', to: '', distance: '', direction: '', description: '' });
const newCard = () => ({
    form: { driver: '', truck: '', route: '', stops: '', date: '' },
    unit: 'miles',
    legs: [newLeg()]
});

function isValidCard(card) {
    return card && typeof card === 'object' && card.form &&
        formFields.every(field => typeof card.form[field] === 'string') &&
        ['miles', 'kilometres'].includes(card.unit) &&
        Array.isArray(card.legs) && card.legs.length > 0 &&
        card.legs.every(leg => leg && legFields.every(field => typeof leg[field] === 'string'));
}

function loadDraft() {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === null) return { card: newCard(), error: '', blocked: false };
        const card = JSON.parse(saved);
        if (isValidCard(card)) return { card, error: '', blocked: false };
    } catch (error) {
        if (!(error instanceof SyntaxError)) {
            return { card: newCard(), error: 'Local storage is unavailable. Your changes may not be saved.', blocked: true };
        }
    }
    return {
        card: newCard(),
        error: 'The saved draft could not be read. It has not been overwritten; clear the card to discard it.',
        blocked: true
    };
}

function App() {
    const [initial] = useState(loadDraft);
    const [card, setCard] = useState(initial.card);
    const [storageError, setStorageError] = useState(initial.error);
    const [storageBlocked, setStorageBlocked] = useState(initial.blocked);
    const { form, legs, unit } = card;

    useEffect(() => {
        if (storageBlocked) return;
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(card));
            setStorageError('');
        } catch (error) {
            setStorageError('The draft could not be saved on this browser. Your changes may be lost on reload.');
        }
    }, [card, storageBlocked]);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setCard(current => ({ ...current, form: { ...current.form, [name]: value } }));
    };

    const handleLegChange = (index, event) => {
        const { name, value } = event.target;
        setCard(current => ({
            ...current,
            legs: current.legs.map((leg, legIndex) =>
                legIndex === index ? { ...leg, [name]: value } : leg)
        }));
    };

    const clearCard = () => {
        if (!window.confirm('Clear the current card and its saved draft?')) return;
        try {
            window.localStorage.removeItem(STORAGE_KEY);
            setCard(newCard());
            setStorageBlocked(false);
            setStorageError('');
        } catch (error) {
            setStorageBlocked(true);
            setStorageError('The saved draft could not be cleared. Your current card has not been cleared.');
        }
    };

    return (
        <div className="App">
            <header className="site-header screen-only">
                <p className="eyebrow">Road Route Card Maker</p>
                <h1>Plan a clear, printable route card</h1>
                <p>Enter your journey details and route legs, then print or save your card as a PDF.</p>
                <nav aria-label="Main navigation">
                    <a className="button" href="#generator">Create a route card</a>
                    <a href="#how-to">How to use</a>
                    <a href="#privacy">Privacy and safety</a>
                </nav>
            </header>

            <main>
                <section id="generator" className="generator" aria-labelledby="generator-title">
                    <div className="screen-only">
                        <h2 id="generator-title">Truck Route Card Generator</h2>
                        <p>Details are saved as one draft in this browser when local storage is available.</p>
                        {storageError && <p className="notice error" role="alert">{storageError}</p>}
                    </div>
                    <form className="route-form screen-only" onSubmit={event => event.preventDefault()}>
                        <h3>Journey details</h3>
                        <label>Driver name<input name="driver" value={form.driver} onChange={handleChange} /></label>
                        <label>Truck number<input name="truck" value={form.truck} onChange={handleChange} /></label>
                        <label>Route description<input name="route" value={form.route} onChange={handleChange} /></label>
                        <label>Stops (comma separated)<input name="stops" value={form.stops} onChange={handleChange} /></label>
                        <label>Date<input name="date" type="date" value={form.date} onChange={handleChange} /></label>
                        <label>Distance unit
                            <select value={unit} onChange={event => setCard(current => ({ ...current, unit: event.target.value }))}>
                                <option value="miles">Miles</option>
                                <option value="kilometres">Kilometres</option>
                            </select>
                        </label>
                        <p className="unit-help">Changing the unit does not convert distances already entered.</p>
                    </form>

                    <section className="route-legs-section screen-only" aria-labelledby="legs-heading">
                        <h3 id="legs-heading">Route Legs</h3>
                        <p id="grid-help">For OS grid references, use the relevant map's format, for example SU 123 456. Check references against your map.</p>
                        <p>On smaller screens, scroll the table sideways to see every field.</p>
                        <div className="table-scroll" role="region" aria-label="Route leg editor" tabIndex="0">
                            <table className="route-legs-table editor-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Leg</th><th scope="col">From (OS grid)</th><th scope="col">To (OS grid)</th>
                                        <th scope="col">Distance ({unit})</th><th scope="col">Direction</th>
                                        <th scope="col">Description</th><th scope="col">Remove</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {legs.map((leg, index) => (
                                        <tr key={index}>
                                            <th scope="row">{index + 1}</th>
                                            {legFields.map(field => (
                                                <td key={field}>
                                                    <input name={field} value={leg[field]}
                                                        aria-label={`Leg ${index + 1} ${field}`}
                                                        aria-describedby={field === 'from' || field === 'to' ? 'grid-help' : undefined}
                                                        onChange={event => handleLegChange(index, event)} />
                                                </td>
                                            ))}
                                            <td>{legs.length > 1 && <button type="button" className="secondary"
                                                aria-label={`Remove leg ${index + 1}`}
                                                onClick={() => setCard(current => ({ ...current, legs: current.legs.filter((_, i) => i !== index) }))}>Remove</button>}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="actions">
                            <button type="button" onClick={() => setCard(current => ({ ...current, legs: [...current.legs, newLeg()] }))}>Add leg</button>
                            <button type="button" className="secondary" onClick={clearCard}>Clear card</button>
                            <button type="button" onClick={() => window.print()}>Print / Save as PDF</button>
                        </div>
                    </section>

                    <section className="route-card-preview" aria-labelledby="preview-heading">
                        <h2 id="preview-heading">Route Card Preview</h2>
                        <div className="route-card">
                            <h3>Truck route card</h3>
                            <div className="card-details">
                                <p><strong>Driver:</strong> {form.driver}</p>
                                <p><strong>Truck:</strong> {form.truck}</p>
                                <p><strong>Route:</strong> {form.route}</p>
                                <p><strong>Stops:</strong> {form.stops}</p>
                                <p><strong>Date:</strong> {form.date}</p>
                            </div>
                            <table className="route-legs-table preview-table">
                                <thead><tr>
                                    <th scope="col">Leg</th><th scope="col">From</th><th scope="col">To</th>
                                    <th scope="col">Distance ({unit})</th><th scope="col">Direction</th><th scope="col">Description</th>
                                </tr></thead>
                                <tbody>
                                    {legs.map((leg, index) => (
                                        <tr key={index}>
                                            <th scope="row">{index + 1}</th>
                                            {legFields.map(field => <td key={field}>{leg[field]}</td>)}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </section>

                <section id="how-to" className="information screen-only">
                    <h2>How to use</h2>
                    <ol>
                        <li>Enter the driver, vehicle, date, route and stops.</li>
                        <li>Choose miles or kilometres and add a leg for each part of the journey.</li>
                        <li>Enter grid references, distance, direction and useful descriptions; check the preview.</li>
                        <li>Select Print / Save as PDF. In the print dialog choose your printer or Save as PDF, and select A4 portrait or landscape.</li>
                    </ol>
                    <p><strong>Example leg:</strong> From SU 123 456 to SU 234 567, 5 miles, north, via the main road. This is illustrative, not a verified route.</p>
                    <p>Use your browser's print preview to check long cards and page breaks before printing. Clear card removes the current card and local draft after confirmation.</p>
                </section>
                <section id="privacy" className="information screen-only">
                    <h2>Privacy and safety</h2>
                    <p>Your draft stays in this browser's local storage; it is not sent to an application server. It is specific to this browser and device, can be removed by browser settings, and is not a backup. Hosting providers may log visits.</p>
                    <p className="notice"><strong>Check your route:</strong> This tool does not verify grid references, road conditions, vehicle dimensions, weight limits or other restrictions. Independently check the route and vehicle suitability before travelling.</p>
                    <p>Other options: <a href="https://github.com/SWight-UK/RoadRouteCardMaker/tree/main/Workfolder/spreadsheet-template">spreadsheet template</a>, <a href="https://github.com/SWight-UK/RoadRouteCardMaker/tree/main/Workfolder/cli-tool-python">Python CLI</a>, <a href="https://github.com/SWight-UK/RoadRouteCardMaker">source code</a> and <a href="https://github.com/SWight-UK/RoadRouteCardMaker/issues">feedback</a>.</p>
                </section>
            </main>
        </div>
    );
}

export default App;
