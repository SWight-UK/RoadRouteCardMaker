import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

const storageKey = 'road-route-card-draft-v1';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('edits the card, removes a leg without losing another, and prints', () => {
  const print = jest.spyOn(window, 'print').mockImplementation(() => {});
  render(<App />);

  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  fireEvent.change(screen.getByLabelText('Leg 1 from'), { target: { value: 'SU 123 456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add leg' }));
  fireEvent.change(screen.getByLabelText('Leg 2 from'), { target: { value: 'SU 234 567' } });
  fireEvent.change(screen.getByLabelText('Leg 2 distance'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Distance unit'), { target: { value: 'kilometres' } });
  fireEvent.click(screen.getByRole('button', { name: 'Remove leg 1' }));

  expect(screen.getByLabelText('Leg 1 from')).toHaveValue('SU 234 567');
  expect(screen.getByLabelText('Leg 1 distance')).toHaveValue('5');
  expect(screen.queryByRole('button', { name: /remove leg/i })).not.toBeInTheDocument();
  const preview = screen.getByRole('region', { name: 'Route Card Preview' });
  expect(within(preview).getByText('Alex')).toBeInTheDocument();
  expect(within(preview).getByText('SU 234 567')).toBeInTheDocument();
  expect(within(preview).getByRole('columnheader', { name: 'Distance (kilometres)' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Print / Save as PDF' }));
  expect(print).toHaveBeenCalledTimes(1);
});

test('restores a draft on reload and clears it only when confirmed', () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  const { unmount } = render(<App />);
  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  fireEvent.change(screen.getByLabelText('Leg 1 description'), { target: { value: 'Via town' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add leg' }));
  fireEvent.change(screen.getByLabelText('Leg 2 to'), { target: { value: 'SU 234 567' } });
  fireEvent.change(screen.getByLabelText('Distance unit'), { target: { value: 'kilometres' } });
  unmount();

  render(<App />);
  expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
  expect(screen.getByLabelText('Leg 1 description')).toHaveValue('Via town');
  expect(screen.getByLabelText('Leg 2 to')).toHaveValue('SU 234 567');
  expect(screen.getByLabelText('Distance unit')).toHaveValue('kilometres');
  fireEvent.click(screen.getByRole('button', { name: 'Clear card' }));
  expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
  fireEvent.click(screen.getByRole('button', { name: 'Clear card' }));
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText('Driver name')).toHaveValue('');
  expect(screen.getByLabelText('Distance unit')).toHaveValue('miles');
  expect(screen.queryByLabelText('Leg 2 to')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(storageKey)).form.driver).toBe('');
});

test('does not overwrite a corrupt draft until the user clears it', () => {
  localStorage.setItem(storageKey, '{bad');
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be read');
  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  expect(localStorage.getItem(storageKey)).toBe('{bad');
  fireEvent.click(screen.getByRole('button', { name: 'Clear card' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(storageKey)).form.driver).toBe('');
});

test('preserves a draft with an invalid shape until cleared', () => {
  const invalid = JSON.stringify({ form: {}, unit: 'miles', legs: [] });
  localStorage.setItem(storageKey, invalid);
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be read');
  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  expect(localStorage.getItem(storageKey)).toBe(invalid);
});

test('warns when storage is unavailable and retains the current card if clearing fails', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent('unavailable');
  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clear card' }));
  expect(screen.getByRole('alert')).toHaveTextContent('could not be cleared');
  expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
});

test('warns when saving fails but keeps editing available', () => {
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
  fireEvent.change(screen.getByLabelText('Driver name'), { target: { value: 'Alex' } });
  expect(screen.getByLabelText('Driver name')).toHaveValue('Alex');
});
