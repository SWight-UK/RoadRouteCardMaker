import { loadPlannerDraft, parsePlannerCard, PLANNER_DRAFT_KEY } from './plannerDraft';
import { newRouteCard } from '../model/routeCard';

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('loads a saved card and retains basic-editor metadata', () => {
    const card = newRouteCard();
    card.basicDetails.driver = 'Alex';
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    expect(loadPlannerDraft()).toMatchObject({ blocked: false, card: { basicDetails: { driver: 'Alex' } } });
});

test('preserves corrupt or malformed cards without overwriting them', () => {
    const invalid = JSON.stringify({ ...newRouteCard(), waypoints: [{ lat: 'invalid', lon: 0 }] });
    localStorage.setItem(PLANNER_DRAFT_KEY, invalid);
    expect(loadPlannerDraft()).toMatchObject({ blocked: true });
    expect(localStorage.getItem(PLANNER_DRAFT_KEY)).toBe(invalid);
    expect(() => parsePlannerCard(JSON.stringify({ ...newRouteCard(), basicDetails: 'bad' }))).toThrow('invalid');
});

test('reports unavailable local storage', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(loadPlannerDraft()).toMatchObject({ blocked: true, error: expect.stringMatching(/unavailable/i) });
});
