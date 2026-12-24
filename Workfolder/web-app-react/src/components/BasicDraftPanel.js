import React, { useState } from 'react';
import { BASIC_FORM_FIELDS } from '../io/basicDraft';
import { copyBasicDraft, readBasicDraft } from '../io/basicMigration';

const labels = {
    driver: 'Driver name', truck: 'Truck number', route: 'Route description',
    stops: 'Stops', date: 'Date'
};

export default function BasicDraftPanel({ details, onDetails, onCopy }) {
    const [preview, setPreview] = useState(null);
    const [error, setError] = useState('');

    const review = () => {
        try {
            setPreview(readBasicDraft());
            setError('');
        } catch (err) {
            setPreview(null);
            setError(err.message);
        }
    };

    const copy = () => {
        try {
            const latest = readBasicDraft();
            if (JSON.stringify(latest) !== JSON.stringify(preview)) {
                setPreview(latest);
                setError('The basic draft changed. Review the updated draft before copying.');
                return;
            }
            if (onCopy(copyBasicDraft(latest))) {
                setPreview(null);
                setError('');
            }
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="panel" aria-labelledby="basic-details-heading">
            <h3 id="basic-details-heading">Basic card details</h3>
            <p className="hint">These details are saved with the planner card and JSON export. Stops remain text, not map waypoints.</p>
            <div className="grid2">
                {BASIC_FORM_FIELDS.map(field => (
                    <label key={field}>{labels[field]}
                        <input value={details[field]} onChange={event => onDetails({ ...details, [field]: event.target.value })} />
                    </label>
                ))}
            </div>
            <button type="button" onClick={review}>Review basic-editor draft</button>
            {error && <div className="error" role="alert">{error}</div>}
            {preview && (
                <div>
                    <h4>Review draft before copying</h4>
                    <p>The existing basic draft will remain unchanged. The planner's current card will be replaced after confirmation.</p>
                    <p>Leg text and units are copied exactly. No waypoints or coordinates are inferred; review locations, distances and the GPX before use.</p>
                    <dl>
                        {BASIC_FORM_FIELDS.map(field => <React.Fragment key={field}>
                            <dt>{labels[field]}</dt><dd>{preview.form[field] || '(blank)'}</dd>
                        </React.Fragment>)}
                        <dt>Distance unit</dt><dd>{preview.unit}</dd>
                    </dl>
                    <div className="migration-table">
                        <table className="route-table">
                            <thead><tr><th>Leg</th><th>From</th><th>To</th><th>Distance</th><th>Direction</th><th>Description</th></tr></thead>
                            <tbody>{preview.legs.map((leg, index) => (
                                <tr key={index}><th>{index + 1}</th><td>{leg.from}</td><td>{leg.to}</td>
                                    <td>{leg.distance}</td><td>{leg.direction}</td><td>{leg.description}</td></tr>
                            ))}</tbody>
                        </table>
                    </div>
                    <button type="button" onClick={copy}>Copy draft to planner</button>
                    <button type="button" onClick={() => setPreview(null)}>Cancel</button>
                </div>
            )}
        </section>
    );
}
