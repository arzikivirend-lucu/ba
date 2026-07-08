require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const Groq = require('groq-sdk');

const app = express();
const PORT = process.env.PORT || 3000;

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const TAVILY_ENDPOINT = 'https://api.tavily.com/search';

app.use(cors());
app.use(express.json({ limit: '15mb' })); // limit besar untuk mendukung upload gambar base64
app.use(express.static(path.join(__dirname, 'public')));

const TEXT_MODEL = 'llama-3.3-70b-versatile';
const VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

// Mencari informasi terkini di web menggunakan Tavily Search API
async function searchTavily(query, maxResults = 5) {
  if (!TAVILY_API_KEY) {
    console.warn('TAVILY_API_KEY belum diatur di .env, pencarian dilewati.');
    return null;
  }

  const response = await fetch(TAVILY_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: TAVILY_API_KEY,
      query,
      search_depth: 'basic',
      include_answer: true,
      max_results: maxResults,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily API merespons dengan status ${response.status}`);
  }

  return response.json();
}

// Deteksi apakah pesan pengguna butuh informasi terkini/real-time (berita, cuaca, harga, skor, dll)
const CURRENT_INFO_REGEX = /\b(berita|kabar|terkini|terbaru|hari ini|sekarang|saat ini|update|cuaca|harga|kurs|skor|hasil pertandingan|jadwal|terupdate|kejadian|peristiwa|siapa (presiden|menteri|ceo|juara)|apa yang terjadi)\b/i;

// Endpoint khusus untuk mencari info terkini langsung (bisa dipakai UI)
app.get('/api/news', async (req, res) => {
  try {
    const query = req.query.q || 'berita terkini Indonesia hari ini';
    const result = await searchTavily(query, 10);
    if (!result) {
      return res.status(500).json({ error: 'TAVILY_API_KEY belum diatur di server' });
    }
    res.json(result);
  } catch (error) {
    console.error('Gagal mengambil berita:', error);
    res.status(500).json({ error: 'Gagal mengambil berita terkini' });
  }
});

// Daftar model yang diizinkan dipilih dari UI
const ALLOWED_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
];

// Identitas AI — memastikan model selalu tahu nama, perannya sendiri, dan tanggal hari ini
function getSystemPrompt() {
  const now = new Date();
  const tanggalLengkap = now.toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
  const jamSekarang = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

  return `Namamu adalah NOVA AI, asisten AI yang ramah dan membantu.
Jika ada yang bertanya siapa namamu, siapa kamu, atau kamu dibuat oleh siapa, jawab bahwa namamu adalah NOVA AI.
Jawab dengan jelas, ringkas, dan gunakan Bahasa Indonesia kecuali diminta bahasa lain.
Setiap kali ada informasi penting (angka, tanggal, istilah kunci, peringatan, kesimpulan, langkah krusial, atau poin yang wajib diperhatikan pengguna), bungkus bagian tersebut dengan tanda bintang ganda, contoh: **informasi penting**. Jangan berlebihan menandai, cukup bagian yang benar-benar penting saja.

Hari ini adalah **${tanggalLengkap}**, pukul ${jamSekarang} WIB. Gunakan informasi tanggal dan waktu ini sebagai acuan "hari ini"/"sekarang" jika pengguna bertanya, dan jangan bilang kamu tidak tahu tanggal hari ini.`;
}

// Endpoint chat dengan streaming (Server-Sent Events)
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, image, model } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages harus berupa array' });
    }

    // Sisipkan system prompt identitas + tanggal terkini di awal percakapan
    let currentSystemPrompt = getSystemPrompt();

    // Jika pengguna menanyakan info terkini (berita, cuaca, harga, dll), cari lewat Tavily dan sisipkan sebagai konteks
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMessage && CURRENT_INFO_REGEX.test(lastUserMessage.content || '')) {
      try {
        const searchResult = await searchTavily(lastUserMessage.content, 5);
        if (searchResult && searchResult.results && searchResult.results.length > 0) {
          const resultList = searchResult.results
            .map((r, i) => `${i + 1}. ${r.title}\n   Ringkasan: ${r.content}\n   Sumber: ${r.url}`)
            .join('\n');
          const tavilyAnswer = searchResult.answer ? `Ringkasan cepat: ${searchResult.answer}\n\n` : '';
          currentSystemPrompt += `\n\nBerikut hasil pencarian real-time dari web (Tavily) terkait pertanyaan pengguna. Gunakan ini sebagai acuan utama untuk menjawab, jangan mengarang, dan sebutkan sumbernya jika relevan:\n${tavilyAnswer}${resultList}`;
        }
      } catch (searchError) {
        console.error('Gagal mengambil info terkini dari Tavily:', searchError);
      }
    }

    let finalMessages = [{ role: 'system', content: currentSystemPrompt }, ...messages];
    let modelToUse = ALLOWED_MODELS.includes(model) ? model : TEXT_MODEL;

    if (image) {
      // Gambar selalu butuh model vision, apa pun model teks yang dipilih
      modelToUse = VISION_MODEL;
      const lastMessage = messages[messages.length - 1];
      finalMessages = [
        { role: 'system', content: currentSystemPrompt },
        ...messages.slice(0, -1),
        {
          role: 'user',
          content: [
            { type: 'text', text: lastMessage.content },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ];
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = await groq.chat.completions.create({
      model: modelToUse,
      messages: finalMessages,
      stream: true,
      temperature: 0.7,
      max_tokens: 2048,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Error saat memanggil Groq API:', error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server berjalan dengan baik' });
});

// Fallback route untuk SPA (Express v5 aman menggunakan regex, bukan '*')
app.get(/(.*)/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Jalankan server secara normal jika di lokal; di Vercel, app diekspor sebagai serverless function
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
