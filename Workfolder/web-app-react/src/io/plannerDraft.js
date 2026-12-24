import { parseCard } from './cardJson';
import { CARD_MODES, DETAIL_FIELDS, newRouteCard } from '../model/routeCard';

export const PLANNER_DRAFT_KEY = 'road-route-planner-draft-v1';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPoint = point => isRecord(point) && Number.isFinite(point.lat) &&
    point.lat >= -90 && point.lat <= 90 && Number.isFinite(point.lon) &&
    point.lon >= -180 && point.lon <= 180 &&
    (point.name === undefined || typeof point.name === 'string');
const optionalString = value => value === undefined || typeof value === 'string';
const validStep = step => isRecord(step) && optionalString(step.road) && optionalString(step.towards) &&
    (!step.start || isPoint(step.start)) && (!step.end || isPoint(step.end)) &&
    (!step.shape || (Array.isArray(step.shape) && step.shape.every(isPoint)));

export function isUsablePlannerCard(card) {
    return isRecord(card) && CARD_MODES.includes(card.mode) && isRecord(card.instructions) &&
        Object.values(card.instructions).every(value => typeof value === 'string') &&
        isRecord(card.basicDetails) && DETAIL_FIELDS.every(key => typeof card.basicDetails[key] === 'string') &&
        isRecord(card.vehicle) && isRecord(card.settings) &&
        ['heightM', 'widthM', 'lengthM', 'weightT', 'axleLoadT'].every(key =>
            typeof card.vehicle[key] === 'string' || (typeof card.vehicle[key] === 'number' && Number.isFinite(card.vehicle[key]))) &&
        typeof card.vehicle.hazmat === 'boolean' &&
        ['valhalla', 'ors', 'osrm'].includes(card.settings.engine) &&
        ['km', 'mi'].includes(card.settings.units) &&
        ['waypoint', 'auto', 'junction'].includes(card.settings.serialMode) &&
        ['both', 'grid', 'latlon'].includes(card.settings.locationFormat) &&
        ['speed', 'router'].includes(card.settings.timeSource) &&
        isRecord(card.settings.engineUrls) &&
        ['valhalla', 'ors', 'osrm'].every(key => typeof card.settings.engineUrls[key] === 'string') &&
        Array.isArray(card.waypoints) && card.waypoints.every(isPoint) &&
        Array.isArray(card.restrictions) && card.restrictions.every(item => isPoint(item) && typeof item.id === 'string' &&
            optionalString(item.description) && optionalString(item.tag) && optionalString(item.value) && optionalString(item.osmUrl)) &&
        Array.isArray(card.serials) && card.serials.every(serial =>
            isRecord(serial) && ['from', 'to', 'route', 'dir', 'distance', 'fromCp', 'toCp', 'legEndName']
                .every(key => optionalString(serial[key])) &&
            ['distanceM', 'durationS'].every(key => serial[key] === undefined ||
                (Number.isFinite(serial[key]) && serial[key] >= 0)) &&
            (!serial.steps || (Array.isArray(serial.steps) && serial.steps.every(validStep))) &&
            (!serial.overrides || isRecord(serial.overrides)) &&
            (!serial.fromPoint || isPoint(serial.fromPoint)) && (!serial.toPoint || isPoint(serial.toPoint)));
}

export function parsePlannerCard(text) {
    const raw = JSON.parse(text);
    if (!isRecord(raw) || (raw.basicDetails !== undefined && (!isRecord(raw.basicDetails) ||
        DETAIL_FIELDS.some(key => !optionalString(raw.basicDetails[key])))) ||
        (raw.vehicle !== undefined && !isRecord(raw.vehicle)) ||
        (raw.settings !== undefined && !isRecord(raw.settings))) {
        throw new Error('The route card contains invalid planner data.');
    }
    const card = parseCard(text);
    if (!isUsablePlannerCard(card)) throw new Error('The route card contains invalid planner data.');
    return card;
}

export function loadPlannerDraft() {
    let text;
    try {
        text = window.localStorage.getItem(PLANNER_DRAFT_KEY);
    } catch (error) {
        return { card: newRouteCard(), blocked: true, error: 'Planner storage is unavailable. Changes may not be saved.' };
    }
    if (text === null) return { card: newRouteCard(), blocked: false, error: '' };
    try {
        return { card: parsePlannerCard(text), blocked: false, error: '' };
    } catch (error) {
        return {
            card: newRouteCard(),
            blocked: true,
            error: 'The saved planner draft could not be read and has not been overwritten. Use New card to discard it.'
        };
    }
}
