const { askGemini } = require('./gemini');

// Mock the @google/generative-ai module
jest.mock('@google/generative-ai', () => {
  const mockGenerateContent = jest.fn();
  const mockGetGenerativeModel = jest.fn(() => ({
    generateContent: mockGenerateContent,
  }));
  const MockGoogleGenerativeAI = jest.fn(() => ({
    getGenerativeModel: mockGetGenerativeModel,
  }));

  return {
    GoogleGenerativeAI: MockGoogleGenerativeAI,
    _mockGenerateContent: mockGenerateContent,
    _mockGetGenerativeModel: mockGetGenerativeModel,
  };
});

const {
  GoogleGenerativeAI,
  _mockGenerateContent,
  _mockGetGenerativeModel,
} = require('@google/generative-ai');

describe('askGemini', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv, GEMINI_API_KEY: 'test-api-key' };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test('throws if GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(askGemini('Hello')).rejects.toThrow(
      'GEMINI_API_KEY environment variable is not set'
    );
  });

  test('initialises GoogleGenerativeAI with the API key from env', async () => {
    _mockGenerateContent.mockResolvedValue({
      response: { text: () => 'Test response' },
    });

    await askGemini('Hello');

    expect(GoogleGenerativeAI).toHaveBeenCalledWith('test-api-key');
  });

  test('requests the gemini-1.5-flash model', async () => {
    _mockGenerateContent.mockResolvedValue({
      response: { text: () => 'Test response' },
    });

    await askGemini('Hello');

    expect(_mockGetGenerativeModel).toHaveBeenCalledWith({
      model: 'gemini-1.5-flash',
    });
  });

  test('returns the text content from the API response', async () => {
    _mockGenerateContent.mockResolvedValue({
      response: { text: () => 'Ali completed 3 jobs last week.' },
    });

    const result = await askGemini('What jobs did Ali complete last week?');

    expect(result).toBe('Ali completed 3 jobs last week.');
  });

  test('passes the prompt to generateContent', async () => {
    const prompt = 'You are an assistant. USER QUESTION: How many jobs today?';
    _mockGenerateContent.mockResolvedValue({
      response: { text: () => '5 jobs completed today.' },
    });

    await askGemini(prompt);

    expect(_mockGenerateContent).toHaveBeenCalledWith(prompt);
  });

  test('throws a descriptive error when the API call fails', async () => {
    _mockGenerateContent.mockRejectedValue(new Error('Network timeout'));

    await expect(askGemini('Hello')).rejects.toThrow(
      'Gemini API call failed: Network timeout'
    );
  });

  test('throws a descriptive error when the API returns an unexpected error', async () => {
    _mockGenerateContent.mockRejectedValue(new Error('API quota exceeded'));

    await expect(askGemini('Hello')).rejects.toThrow(
      'Gemini API call failed: API quota exceeded'
    );
  });
});
