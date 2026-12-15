const providerConfig = {
  gemini: { key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL' },
  anthropic: { key: 'ANTHROPIC_API_KEY', model: 'ANTHROPIC_MODEL' },
  openai: { key: 'OPENAI_API_KEY', model: 'OPENAI_MODEL' },
};

function cors(req, res) {
  const origin = req.headers.origin || '';
  const allowed = new Set([
    'https://kietdes.github.io',
    process.env.SITE_ORIGIN,
    process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
    'http://localhost:3000',
  ].filter(Boolean));
  if (allowed.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
}

module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Chỉ nhận POST.' });

  const body = req.body || {};
  const provider = String(body.provider || 'gemini').toLowerCase();
  const config = providerConfig[provider];
  if (!config) return res.status(400).json({ error: 'Nhà cung cấp chưa được hỗ trợ.' });
  const apiKey = process.env[config.key];
  const model = process.env[config.model];
  if (!apiKey || !model) return res.status(503).json({ error: `Thiếu ${config.key} hoặc ${config.model} trên máy chủ.` });

  const level = Math.max(1, Math.min(5, Number(body.level) || 1));
  const messages = Array.isArray(body.messages)
    ? body.messages.slice(-12).filter(m => ['user', 'assistant'].includes(m?.role) && typeof m?.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, 1500) }))
    : [];
  if (!messages.length || messages.at(-1).role !== 'user') return res.status(400).json({ error: 'Hãy gửi một câu trước.' });

  const system = typeof body.system === 'string' && body.system.length < 4000 ? body.system : `Bạn là người hướng dẫn tiếng Trung cho người Việt. Hội thoại ở HSK ${level}; chỉ dùng cấu trúc và từ vựng gần cấp này. Trả lời thân thiện, ngắn, có ích cho luyện nói. Mẫu trả lời: dòng 1 tiếng Trung giản thể tự nhiên; dòng 2 pinyin; dòng 3 nghĩa/nhận xét bằng tiếng Việt. Nếu người học sai, sửa nhẹ và đưa một cách nói tự nhiên hơn. Không giả làm người nổi tiếng.`;
  try {
    let url, headers = { 'Content-Type': 'application/json' }, payload;
    if (provider === 'gemini') {
      url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      headers['x-goog-api-key'] = apiKey;
      payload = {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.65, maxOutputTokens: 500 },
      };
    } else if (provider === 'anthropic') {
      url = 'https://api.anthropic.com/v1/messages';
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      payload = { model, max_tokens: 500, system, messages: messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })) };
    } else {
      url = 'https://api.openai.com/v1/responses';
      headers.Authorization = `Bearer ${apiKey}`;
      payload = { model, instructions: system, input: messages.map(m => ({ role: m.role, content: m.content })), max_output_tokens: 500 };
    }
    const upstream = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(502).json({ error: result.error?.message || result.message || `Nhà cung cấp trả về ${upstream.status}.` });
    let message = '';
    if (provider === 'gemini') message = result.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    else if (provider === 'anthropic') message = result.content?.filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    else message = result.output_text || result.output?.flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('\n').trim();
    if (!message) return res.status(502).json({ error: 'Nhà cung cấp không trả về câu trả lời văn bản.' });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ message });
  } catch (error) {
    return res.status(502).json({ error: 'Không kết nối được nhà cung cấp AI.' });
  }
};