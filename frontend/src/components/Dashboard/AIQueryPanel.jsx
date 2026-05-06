import { useState, useRef, useEffect } from 'react';
import { postAIQuery } from '../../services/api';
import './AIQueryPanel.css';

function AIQueryPanel() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const historyRef = useRef(null);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    if (historyRef.current) {
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const isInputEmpty = input.trim() === '';

  async function handleSubmit() {
    if (isInputEmpty || loading) return;

    const question = input.trim();
    setInput('');
    setError(null);

    // Append user message immediately
    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setLoading(true);

    try {
      const { answer } = await postAIQuery(question);
      setMessages((prev) => [...prev, { role: 'ai', text: answer }]);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  }

  return (
    <div className="ai-query-panel">
      <h2 className="ai-query-panel__title">AI Operations Assistant</h2>

      <div className="ai-query-panel__history" ref={historyRef}>
        {messages.length === 0 && !loading && (
          <div className="ai-query-panel__empty">
            Ask a question about operations data — jobs, technicians, revenue, and more.
          </div>
        )}

        {messages.map((msg, index) => (
          <div
            key={index}
            className={`ai-query-panel__message ai-query-panel__message--${msg.role}`}
          >
            <span className="ai-query-panel__message-label">
              {msg.role === 'user' ? 'You' : 'AI'}
            </span>
            <p className="ai-query-panel__message-text">{msg.text}</p>
          </div>
        ))}

        {loading && (
          <div className="ai-query-panel__loading" aria-live="polite">
            <span className="ai-query-panel__loading-dots">Thinking…</span>
          </div>
        )}

        {error && (
          <div className="ai-query-panel__error" role="alert">
            {error}
          </div>
        )}
      </div>

      <div className="ai-query-panel__input-area">
        <input
          type="text"
          className="ai-query-panel__input"
          placeholder="Ask about jobs, technicians, revenue…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
          aria-label="Query input"
        />
        <button
          className="ai-query-panel__send-btn"
          onClick={handleSubmit}
          disabled={isInputEmpty || loading}
          aria-label="Send query"
        >
          Send
        </button>
      </div>
    </div>
  );
}

export default AIQueryPanel;
