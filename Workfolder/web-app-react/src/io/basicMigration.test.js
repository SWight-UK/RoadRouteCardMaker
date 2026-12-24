import { BASIC_DRAFT_KEY } from './basicDraft';
import { copyBasicDraft, readBasicDraft } from './basicMigration';
import { parsePlannerCard } from './plannerDraft';
import { serialiseCard } from './cardJson';
import { recompute } from '../card/serials';

const draft = {
    form: { driver: 'Alex', truck: 'T1', route: 'Delivery', stops: 'First, second', date: '2026-10-12' },
    unit: 'miles',
    legs: [
        { from: 'SU 123 456', to: 'SU 234 567', distance: '5 miles', direction: 'N', description: 'Via town' },
        { from: '', to: 'Somewhere', distance: '2', direction: '', description: '' }
    ]
};

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

test('copies all basic details and raw legs without inventing map points', () => {
    const saved = JSON.stringify(draft);
    localStorage.setItem(BASIC_DRAFT_KEY, saved);
    const copy = copyBasicDraft(readBasicDraft());
    expect(copy.basicDetails).toEqual(draft.form);
    expect(copy.settings.units).toBe('mi');
    expect(copy.waypoints).toEqual([]);
    expect(copy.serials[0]).toMatchObject({
        from: 'SU 123 456', to: 'SU 234 567', distance: '5 miles', dir: 'N', route: 'Via town'
    });
    expect(copy.serials[1].to).toBe('Somewhere');
    const serials = recompute(copy.serials, copy.settings, copy.instructions);
    expect(serials[0].totalDistance).toBe('Unavailable');
    expect(serials[1].totalDistance).toBe('Unavailable');
    expect(parsePlannerCard(serialiseCard({ ...copy, serials })).basicDetails).toEqual(draft.form);
    expect(localStorage.getItem(BASIC_DRAFT_KEY)).toBe(saved);
});

test('preserves invalid or unreadable source drafts', () => {
    localStorage.setItem(BASIC_DRAFT_KEY, '{bad');
    expect(() => readBasicDraft()).toThrow('not valid JSON');
    expect(localStorage.getItem(BASIC_DRAFT_KEY)).toBe('{bad');
    localStorage.setItem(BASIC_DRAFT_KEY, JSON.stringify({ ...draft, legs: [] }));
    expect(() => readBasicDraft()).toThrow('invalid format');
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => readBasicDraft()).toThrow('could not be read');
});
