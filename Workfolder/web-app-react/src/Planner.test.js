import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Planner from './Planner';
import { getRoute } from './routing/routers';
import { BASIC_DRAFT_KEY } from './io/basicDraft';
import { PLANNER_DRAFT_KEY } from './io/plannerDraft';
import { newRouteCard } from './model/routeCard';

jest.mock('./components/MapPanel', () => function MockMap() {
    return <div data-testid="map" />;
});
jest.mock('./routing/routers', () => ({
    ...jest.requireActual('./routing/routers'),
    getRoute: jest.fn()
}));

beforeEach(() => {
    localStorage.clear();
    getRoute.mockReset();
});
afterEach(() => jest.restoreAllMocks());

test('reviews and copies the basic draft without changing its original', () => {
    const basic = {
        form: { driver: 'Alex', truck: 'T1', route: 'Delivery', stops: 'First, second', date: '2026-10-12' },
        unit: 'kilometres',
        legs: [{ from: 'SU 123 456', to: 'SU 234 567', distance: '5', direction: 'N', description: 'Via town' }]
    };
    const saved = JSON.stringify(basic);
    localStorage.setItem(BASIC_DRAFT_KEY, saved);
    const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { unmount } = render(<Planner />);

    fireEvent.click(screen.getByRole('button', { name: 'Review basic-editor draft' }));
    expect(screen.getByText('Review draft before copying')).toBeInTheDocument();
    expect(screen.getByText('SU 123 456')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy draft to planner' }));
    expect(screen.getByLabelText('Driver name')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Copy draft to planner' }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
    expect(screen.getByLabelText('Stops')).toHaveValue('First, second');
    expect(localStorage.getItem(BASIC_DRAFT_KEY)).toBe(saved);
    expect(JSON.parse(localStorage.getItem(PLANNER_DRAFT_KEY)).waypoints).toEqual([]);
    unmount();

    render(<Planner />);
    expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
    expect(screen.getByLabelText('Stops')).toHaveValue('First, second');
    expect(screen.getByDisplayValue('Via town')).toBeInTheDocument();
    expect(localStorage.getItem(BASIC_DRAFT_KEY)).toBe(saved);
});

test('preserves a corrupt planner draft until confirmed clearing', () => {
    localStorage.setItem(PLANNER_DRAFT_KEY, '{bad');
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Planner />);
    expect(screen.getByRole('alert')).toHaveTextContent('has not been overwritten');
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
    expect(localStorage.getItem(PLANNER_DRAFT_KEY)).toBe('{bad');
    fireEvent.click(screen.getByRole('button', { name: 'New card' }));
    expect(screen.getByLabelText('Driver name')).toHaveValue('');
    expect(JSON.parse(localStorage.getItem(PLANNER_DRAFT_KEY)).basicDetails.driver).toBe('');
});

test('requires replanning after reload or changing the vehicle', async () => {
    const card = newRouteCard();
    card.waypoints = [{ lat: 51.2, lon: -1.8, name: 'A' }, { lat: 51.3, lon: -1.7, name: 'B' }];
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    getRoute.mockResolvedValue({
        truckAware: true,
        geometry: [[51.2, -1.8], [51.3, -1.7]],
        legs: [{ distanceM: 1000, durationS: 100, steps: [] }]
    });
    render(<Planner />);
    const exportButton = screen.getByRole('button', { name: 'Export GPX for ATAK' });
    expect(exportButton).toBeDisabled();
    expect(screen.getByText(/route is not current/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Plan route' }));
    await waitFor(() => expect(exportButton).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Height (m)'), { target: { value: '4.2' } });
    expect(exportButton).toBeDisabled();
    expect(screen.getByText(/route is not current/i)).toBeInTheDocument();
});

test('does not replace serials when route confirmation is cancelled', () => {
    const card = newRouteCard();
    card.waypoints = [{ lat: 51.2, lon: -1.8, name: 'A' }, { lat: 51.3, lon: -1.7, name: 'B' }];
    card.serials = [{ from: 'Manual start', to: 'Manual end', steps: [], overrides: { from: true, to: true } }];
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Planner />);
    fireEvent.click(screen.getByRole('button', { name: 'Plan route' }));
    expect(getRoute).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Manual start')).toBeInTheDocument();
});

test('does not apply a routing response after the card changes', async () => {
    const card = newRouteCard();
    card.waypoints = [{ lat: 51.2, lon: -1.8, name: 'A' }, { lat: 51.3, lon: -1.7, name: 'B' }];
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    let resolveRoute;
    getRoute.mockReturnValue(new Promise(resolve => { resolveRoute = resolve; }));
    render(<Planner />);
    fireEvent.click(screen.getByRole('button', { name: 'Plan route' }));
    fireEvent.change(screen.getByLabelText('Height (m)'), { target: { value: '4.2' } });
    resolveRoute({ truckAware: true, geometry: [], legs: [] });
    expect(await screen.findByText(/card changed during planning/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export GPX for ATAK' })).toBeDisabled();
});

test('pauses autosave when the planner draft changes in another tab', () => {
    render(<Planner />);
    const other = JSON.stringify({ ...newRouteCard(), basicDetails: { ...newRouteCard().basicDetails, driver: 'Other tab' } });
    localStorage.setItem(PLANNER_DRAFT_KEY, other);
    fireEvent(window, new StorageEvent('storage', { key: PLANNER_DRAFT_KEY, newValue: other }));
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'This tab' } });
    expect(screen.getByRole('alert')).toHaveTextContent('autosave is paused');
    expect(localStorage.getItem(PLANNER_DRAFT_KEY)).toBe(other);
});
