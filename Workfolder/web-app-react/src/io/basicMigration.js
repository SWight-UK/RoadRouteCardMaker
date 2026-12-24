import { BASIC_DRAFT_KEY, isValidBasicDraft } from './basicDraft';
import { newRouteCard } from '../model/routeCard';

export function readBasicDraft() {
    let text;
    try {
        text = window.localStorage.getItem(BASIC_DRAFT_KEY);
    } catch (error) {
        throw new Error('The basic draft could not be read from this browser.');
    }
    if (text === null) throw new Error('No basic-editor draft was found in this browser.');
    let draft;
    try {
        draft = JSON.parse(text);
    } catch (error) {
        throw new Error('The basic draft is not valid JSON. It has not been changed.');
    }
    if (!isValidBasicDraft(draft)) {
        throw new Error('The basic draft has an invalid format. It has not been changed.');
    }
    return draft;
}

export function copyBasicDraft(draft) {
    if (!isValidBasicDraft(draft)) throw new Error('The basic draft has an invalid format.');
    const card = newRouteCard();
    return {
        ...card,
        basicDetails: { ...draft.form },
        settings: { ...card.settings, units: draft.unit === 'miles' ? 'mi' : 'km' },
        serials: draft.legs.map(leg => ({
            from: leg.from,
            to: leg.to,
            distance: leg.distance,
            route: leg.description,
            dir: leg.direction,
            overrides: { from: true, to: true, route: true, dir: true },
            steps: []
        }))
    };
}
