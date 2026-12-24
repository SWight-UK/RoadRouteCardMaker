import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Planner from './Planner';
import { getRoute } from './routing/routers';
import { fetchRestrictions } from './restrictions/overpass';
import { PLANNER_DRAFT_KEY } from './io/plannerDraft';
import { mergeCriticalPoints, newRouteCard } from './model/routeCard';

jest.mock('./components/MapPanel', () => function MockMap() {
    return <div data-testid="map" />;
});
jest.mock('./routing/routers', () => ({
    ...jest.requireActual('./routing/routers'),
    getRoute: jest.fn()
}));
jest.mock('./restrictions/overpass', () => ({
    ...jest.requireActual('./restrictions/overpass'),
    fetchRestrictions: jest.fn()
}));

beforeEach(() => {
    localStorage.clear();
    getRoute.mockReset();
    fetchRestrictions.mockReset();
});
afterEach(() => jest.restoreAllMocks());

test('switches modes without losing values and prints only the selected layout', () => {
    const card = newRouteCard();
    const oldDraft = '{"legacy":"untouched"}';
    localStorage.setItem('road-route-card-draft-v1', oldDraft);
    card.instructions.criticalPts = mergeCriticalPoints('Driver notes', 'Height limit: 4 m');
    card.instructions.relPt = 'Different release point';
    card.serials = [{ from: 'SU 123 456', to: 'SU 234 567', route: 'Test road', distance: '5', overrides: {} }];
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    const { unmount } = render(<Planner />);

    expect(screen.getByLabelText('Card mode')).toHaveValue('civilian');
    fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText('Important notes'), { target: { value: 'Driver notes ' } });
    expect(screen.getByLabelText('Important notes')).toHaveValue('Driver notes ');
    expect(screen.getByText('Height limit: 4 m')).toBeInTheDocument();
    const print = document.querySelector('.print-card');
    expect(within(print).getByText('Alex')).toBeInTheDocument();
    expect(within(print).getByText('Test road')).toBeInTheDocument();
    expect(print).not.toHaveTextContent('Convoy Flags');
    expect(screen.getByLabelText('Start location (from route table)')).toHaveValue('SU 123 456');
    expect(screen.getByLabelText('Destination location (from route table)')).toHaveValue('SU 234 567');
    expect(print).not.toHaveTextContent('Different release point');

    fireEvent.change(screen.getByLabelText('Card mode'), { target: { value: 'military' } });
    fireEvent.change(screen.getByLabelText('7. Packet Intervals'), { target: { value: '10 min' } });
    expect(within(print).getByText('10 min')).toBeInTheDocument();
    expect(print).toHaveTextContent('Convoy Flags');
    expect(print).not.toHaveTextContent('Alex');
    fireEvent.change(screen.getByLabelText('Card mode'), { target: { value: 'civilian' } });
    expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
    expect(screen.getByLabelText('Important notes')).toHaveValue('Driver notes ');
    expect(print).not.toHaveTextContent('10 min');
    const saved = JSON.parse(localStorage.getItem(PLANNER_DRAFT_KEY));
    expect(saved).toMatchObject({ mode: 'civilian', instructions: { timeBetweenPackets: '10 min' } });
    expect(localStorage.getItem('road-route-card-draft-v1')).toBe(oldDraft);
    unmount();

    const restored = render(<Planner />);
    expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
    fireEvent.change(screen.getByLabelText('Card mode'), { target: { value: 'military' } });
    expect(screen.getByLabelText('7. Packet Intervals')).toHaveValue('10 min');
    expect(screen.getByLabelText(/5\. Location of Release Point/)).toHaveValue('Different release point');
    restored.unmount();
    render(<Planner />);
    expect(screen.getByLabelText('Card mode')).toHaveValue('military');
    expect(screen.getByLabelText('7. Packet Intervals')).toHaveValue('10 min');
});

test('restriction checks preserve civilian notes and display updated advisory results', async () => {
    const card = newRouteCard();
    card.waypoints = [{ lat: 51.2, lon: -1.8, name: 'A' }, { lat: 51.3, lon: -1.7, name: 'B' }];
    card.instructions.criticalPts = 'Driver notes ';
    localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(card));
    getRoute.mockResolvedValue({
        truckAware: true, geometry: [[51.2, -1.8], [51.3, -1.7]],
        legs: [{ distanceM: 1000, durationS: 100, steps: [] }]
    });
    fetchRestrictions.mockResolvedValue([{
        id: 'node/1/maxheight', lat: 51.2, lon: -1.8, onRoute: true, conflict: true,
        description: 'Height limit: 4 m', osmUrl: 'https://www.openstreetmap.org/node/1'
    }]);
    render(<Planner />);
    fireEvent.click(screen.getByRole('button', { name: 'Plan route' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check HGV restrictions' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Check HGV restrictions' }));
    expect(await screen.findByRole('heading', { name: 'Advisory restrictions' })).toBeInTheDocument();
    expect(document.querySelector('.restriction-notes')).toHaveTextContent('!! Height limit: 4 m');
    expect(screen.getByLabelText('Important notes')).toHaveValue('Driver notes ');
    expect(document.querySelector('.print-card')).toHaveTextContent('Height limit: 4 m');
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
    fireEvent.change(screen.getByLabelText('Card mode'), { target: { value: 'military' } });
    expect(exportButton).toBeEnabled();
    fireEvent.click(exportButton);
    expect(screen.getByRole('button', { name: 'Download .gpx' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Card mode'), { target: { value: 'civilian' } });
    expect(exportButton).toBeEnabled();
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
    expect(screen.getByLabelText('Leg 1 From')).toHaveValue('Manual start');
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
