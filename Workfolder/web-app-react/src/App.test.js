import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the route card generator', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: /truck route card generator/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /route legs/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /route card preview/i })).toBeInTheDocument();
});
