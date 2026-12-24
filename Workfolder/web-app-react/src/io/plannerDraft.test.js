import { loadPlannerDraft, parsePlannerCard, PLANNER_DRAFT_KEY } from './plannerDraft';
import { newRouteCard } from '../model/routeCard';
import { serialiseCard } from './cardJson';

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('loads a saved card and retains journey details', () => {
    const card = newRouteCard();
    card.basicDetails.driver = 'Alex';
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    expect(loadPlannerDraft()).toMatchObject({ blocked: false, card: { basicDetails: { driver: 'Alex' } } });
});

test('loads an older card in the military layout without discarding instructions', () => {
    const card = newRouteCard();
    delete card.mode;
    card.instructions.timeBetweenPackets = '5 min';
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    expect(loadPlannerDraft()).toMatchObject({
        blocked: false, card: { mode: 'military', instructions: { timeBetweenPackets: '5 min' } }
    });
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

test('retains mode and hidden military instructions in JSON and rejects invalid modes', () => {
    const card = newRouteCard();
    card.instructions.contactTelSqnOps = '01234';
    const restored = parsePlannerCard(serialiseCard(card));
    expect(restored).toMatchObject({ mode: 'civilian', instructions: { contactTelSqnOps: '01234' } });
    expect(() => parsePlannerCard(JSON.stringify({ ...card, mode: 'other' }))).toThrow(/mode/i);
});
