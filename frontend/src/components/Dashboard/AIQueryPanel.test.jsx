import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AIQueryPanel from './AIQueryPanel';

// Mock the api service module
vi.mock('../../services/api', () => ({
  postAIQuery: vi.fn(),
}));

import { postAIQuery } from '../../services/api';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AIQueryPanel', () => {
  // ── Send button disabled states ────────────────────────────────────────────

  it('Send button is disabled when input is empty', () => {
    render(<AIQueryPanel />);
    const sendBtn = screen.getByRole('button', { name: /send/i });
    expect(sendBtn).toBeDisabled();
  });

  it('Send button is disabled when input is whitespace-only', async () => {
    const user = userEvent.setup();
    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });
    const sendBtn = screen.getByRole('button', { name: /send/i });

    await user.type(input, '   ');
    expect(sendBtn).toBeDisabled();
  });

  it('Send button is enabled when input has non-whitespace text', async () => {
    const user = userEvent.setup();
    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });
    const sendBtn = screen.getByRole('button', { name: /send/i });

    await user.type(input, 'How many jobs today?');
    expect(sendBtn).not.toBeDisabled();
  });

  // ── Successful submission ──────────────────────────────────────────────────

  it('submitting a valid question appends both the user message and AI response to history', async () => {
    const user = userEvent.setup();
    postAIQuery.mockResolvedValue({ answer: 'Ali completed 3 jobs.' });

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });
    const sendBtn = screen.getByRole('button', { name: /send/i });

    await user.type(input, 'What jobs did Ali complete?');
    await user.click(sendBtn);

    await waitFor(() => {
      expect(screen.getByText('What jobs did Ali complete?')).toBeInTheDocument();
      expect(screen.getByText('Ali completed 3 jobs.')).toBeInTheDocument();
    });
  });

  it('clears the input field after submission', async () => {
    const user = userEvent.setup();
    postAIQuery.mockResolvedValue({ answer: 'Done.' });

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'How many jobs today?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(input).toHaveValue('');
    });
  });

  it('submitting via Enter key works the same as clicking Send', async () => {
    const user = userEvent.setup();
    postAIQuery.mockResolvedValue({ answer: 'Revenue is RM1200.' });

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'What is the revenue?');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(screen.getByText('What is the revenue?')).toBeInTheDocument();
      expect(screen.getByText('Revenue is RM1200.')).toBeInTheDocument();
    });
  });

  // ── Loading indicator ──────────────────────────────────────────────────────

  it('loading indicator is shown while request is in flight', async () => {
    const user = userEvent.setup();
    // Never resolves during this test
    postAIQuery.mockReturnValue(new Promise(() => {}));

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'How many jobs today?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    expect(screen.getByText(/thinking/i)).toBeInTheDocument();
  });

  it('loading indicator is hidden after response is received', async () => {
    const user = userEvent.setup();
    postAIQuery.mockResolvedValue({ answer: 'Done.' });

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'How many jobs today?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.queryByText(/thinking/i)).not.toBeInTheDocument();
    });
  });

  // ── Error handling ─────────────────────────────────────────────────────────

  it('error message is displayed when the API returns an error', async () => {
    const user = userEvent.setup();
    postAIQuery.mockRejectedValue(new Error('AI service unavailable. Please try again.'));

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'What jobs did Ali complete?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/AI service unavailable/i)).toBeInTheDocument();
    });
  });

  it('shows fallback error message when error has no message', async () => {
    const user = userEvent.setup();
    postAIQuery.mockRejectedValue({});

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'What jobs did Ali complete?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    });
  });

  it('input remains enabled after an error so the user can retry', async () => {
    const user = userEvent.setup();
    postAIQuery.mockRejectedValue(new Error('Network error'));

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, 'How many jobs today?');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(input).not.toBeDisabled();
  });

  // ── API call ───────────────────────────────────────────────────────────────

  it('calls postAIQuery with the trimmed question', async () => {
    const user = userEvent.setup();
    postAIQuery.mockResolvedValue({ answer: 'Done.' });

    render(<AIQueryPanel />);
    const input = screen.getByRole('textbox', { name: /query input/i });

    await user.type(input, '  How many jobs today?  ');
    await user.click(screen.getByRole('button', { name: /send/i }));

    await waitFor(() => {
      expect(postAIQuery).toHaveBeenCalledWith('How many jobs today?');
    });
  });
});
