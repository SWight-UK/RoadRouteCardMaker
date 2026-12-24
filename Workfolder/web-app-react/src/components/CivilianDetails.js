import React from 'react';
import { CIVILIAN_FIELDS, civilianFieldValue, mergeCriticalPoints, splitCriticalPoints } from '../model/routeCard';

export default function CivilianDetails({ card, serials, onDetails, onInstructions }) {
    const { notes, restrictions } = splitCriticalPoints(card.instructions.criticalPts);
    const update = (field, value) => {
        if (field.source === 'basicDetails') onDetails({ ...card.basicDetails, [field.key]: value });
        else onInstructions({
            ...card.instructions,
            [field.key]: field.key === 'criticalPts' ? mergeCriticalPoints(value, restrictions) : value
        });
    };

    return (
        <section className="panel" aria-labelledby="civilian-details-heading">
            <h3 id="civilian-details-heading">Journey details</h3>
            <p className="hint">Add stops as map waypoints to include them in the route. Stop notes alone do not change the route.
                Review the start and destination names when replanning.</p>
            <div className="instructions-form">
                {CIVILIAN_FIELDS.map(field => {
                    const value = field.key === 'criticalPts' ? notes : civilianFieldValue(field, card, serials);
                    return (
                        <label key={field.key} className={field.multiline ? 'wide' : ''}>
                            {field.label}
                            {field.source === 'route' ? (
                                <input value={value} readOnly aria-describedby="civilian-locations-hint" />
                            ) : field.multiline ? (
                                <textarea rows={3} value={value} onChange={event => update(field, event.target.value)} />
                            ) : (
                                <input value={value} onChange={event => update(field, event.target.value)} />
                            )}
                        </label>
                    );
                })}
            </div>
            <p id="civilian-locations-hint" className="hint">Locations follow the first From and last To in the route table; edit the table to change them.</p>
            {restrictions && <div>
                <h4>Advisory restrictions</h4>
                <p className="restriction-notes">{restrictions}</p>
            </div>}
        </section>
    );
}
