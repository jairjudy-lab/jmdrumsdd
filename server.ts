import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const BOOTSTRAP_ADMIN_EMAIL = 'jairjudy@gmail.com';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) return null;
  try {
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

const firebaseConfig = loadFirebaseConfig();

async function verifyAdminRequest(req: express.Request): Promise<{ ok: boolean; uid?: string; email?: string; error?: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Token de autenticação ausente.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, error: 'Token de autenticação inválido.' };
  }

  if (!firebaseConfig?.apiKey) {
    return { ok: false, error: 'Configuração do Firebase ausente no servidor.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      return { ok: false, error: 'Sessão expirada ou inválida. Faça login novamente.' };
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId || !user.email || !user.emailVerified) {
      return { ok: false, error: 'Conta não verificada ou inválida.' };
    }

    if (user.email === BOOTSTRAP_ADMIN_EMAIL) {
      return { ok: true, uid: user.localId, email: user.email };
    }

    // Verify membership in /admins/{uid} using the verified caller's token
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(user.localId)}`;

    const adminRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });

    if (!adminRes.ok) {
      return { ok: false, error: 'Acesso restrito a administradores autorizados.' };
    }

    return { ok: true, uid: user.localId, email: user.email };
  } catch (err) {
    console.error('Auth verification error:', err);
    return { ok: false, error: 'Erro ao validar permissões administrativas.' };
  }
}

const VALID_CATEGORIES = [
  'Baterias acústicas',
  'Baterias eletrônicas',
  'Vintage & Raridades',
  'Caixas',
  'Pratos',
  'Ferragens',
  'Peles',
  'Baquetas',
  'Cases e Bags',
  'Peças de reposição',
  'Acessórios',
  'Percussão complementar',
  'Serviços de luthieria',
];

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'jm-drums-abc-catalog' });
  });

  app.post('/api/ai/smart-catalog', async (req, res) => {
    const authCheck = await verifyAdminRequest(req);
    if (!authCheck.ok) {
      res.status(401).json({ ok: false, error: authCheck.error || 'Não autorizado.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'Chave GEMINI_API_KEY não configurada no ambiente do servidor.',
      });
      return;
    }

    const body = req.body as {
      brand?: unknown;
      model?: unknown;
      categoryHint?: unknown;
      notes?: unknown;
      images?: unknown;
    };

    const brand = typeof body.brand === 'string' ? body.brand.trim().slice(0, 120) : '';
    const model = typeof body.model === 'string' ? body.model.trim().slice(0, 160) : '';
    const categoryHint = typeof body.categoryHint === 'string' ? body.categoryHint.trim().slice(0, 100) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1000) : '';
    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 4) : [];

    const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    for (const img of rawImages) {
      if (
        img &&
        typeof img === 'object' &&
        typeof (img as { mimeType?: unknown }).mimeType === 'string' &&
        typeof (img as { data?: unknown }).data === 'string'
      ) {
        const mimeType = (img as { mimeType: string }).mimeType;
        const data = (img as { data: string }).data;
        if (ALLOWED_IMAGE_MIMES.has(mimeType) && data.length > 20 && data.length <= 4_500_000) {
          imageParts.push({ inlineData: { mimeType, data } });
        }
      }
    }

    if (!brand && !model && imageParts.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Informe ao menos a marca/modelo ou envie uma fotografia do instrumento.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const researchPrompt = `Você é um especialista sênior em baterias acústicas, baterias eletrônicas, caixas, pratos, ferragens e percussão para a loja JM Drums ABC (Brasil).
Analise as informações e fotografias enviadas pelo administrador:
- Marca informada: ${brand || 'Não informada (identificar visualmente se possível)'}
- Modelo informado: ${model || 'Não informado (identificar visualmente se possível)'}
- Categoria sugerida pelo admin: ${categoryHint || 'Automática'}
- Observações do admin: ${notes || 'Nenhuma'}

REGRAS ESTRITAS DE INTEGRIDADE:
1. Priorize informações provenientes de sites oficiais dos fabricantes, manuais técnicos e catálogos oficiais.
2. NUNCA invente especificações técnicas, medidas em polegadas, madeiras, ligas, anos ou preços.
3. Tudo o que não puder ser confirmado com segurança nas fotos ou nas fontes pesquisadas deve ser explicitamente marcado como "A confirmar".
4. Utilize polegadas (") para medidas de tambores, caixas e pratos, e português do Brasil técnico e comercial.

Pesquise e descreva:
- Identificação preliminar (marca, modelo, série, possível ano/período, país de origem, cor/acabamento visível, material, condição aparente).
- Categoria mais adequada entre: ${VALID_CATEGORIES.join(', ')}.
- Especificações técnicas verificadas (e lista clara do que ficou "A confirmar").`;

      const researchContents =
        imageParts.length > 0
          ? { parts: [...imageParts, { text: researchPrompt }] }
          : researchPrompt;

      const researchResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: researchContents,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const researchText = researchResponse.text || '';
      const rawChunks = researchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();

      for (const chunk of rawChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      const extractionPrompt = `Com base EXCLUSIVAMENTE na análise visual e na pesquisa técnica abaixo, preencha o JSON estruturado para o cadastro do instrumento na JM Drums ABC.
Lembre-se:
- Tudo em português do Brasil.
- Não invente dados: use "A confirmar" em campos técnicos não comprovados.
- Slogan da loja (quando aplicável): "Aqui, literalmente, você encontra as melhores oportunidades."
- Instagram oficial: @jmdrumsabc.
- A categoria sugerida DEVE ser exatamente uma destas: ${VALID_CATEGORIES.join(' | ')}.

=== DADOS DA PESQUISA E ANÁLISE ===
Marca informada: ${brand || 'Não informada'}
Modelo informado: ${model || 'Não informado'}
Observações: ${notes || 'Nenhuma'}

${researchText}`;

      const extractionContents =
        imageParts.length > 0
          ? { parts: [...imageParts, { text: extractionPrompt }] }
          : extractionPrompt;

      const structuredResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: extractionContents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              preliminaryIdentification: {
                type: Type.OBJECT,
                properties: {
                  brand: { type: Type.STRING },
                  model: { type: Type.STRING },
                  series: { type: Type.STRING },
                  year: { type: Type.STRING },
                  originCountry: { type: Type.STRING },
                  color: { type: Type.STRING },
                  finish: { type: Type.STRING },
                  material: { type: Type.STRING },
                  estimatedCondition: { type: Type.STRING },
                  conservationNotes: { type: Type.STRING },
                },
                required: ['brand', 'model', 'series', 'year', 'originCountry', 'color', 'finish', 'material', 'estimatedCondition'],
              },
              suggestedCategory: { type: Type.STRING },
              suggestedSubcategory: { type: Type.STRING },
              technicalSpecs: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  woodOrAlloy: { type: Type.STRING },
                  plies: { type: Type.STRING },
                  thickness: { type: Type.STRING },
                  hardwareFinish: { type: Type.STRING },
                  hoops: { type: Type.STRING },
                  lugsAndTuning: { type: Type.STRING },
                  drumDimensions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  cymbalType: { type: Type.STRING },
                  cymbalDiameter: { type: Type.STRING },
                  cymbalWeight: { type: Type.STRING },
                  snareDiameter: { type: Type.STRING },
                  snareDepth: { type: Type.STRING },
                  edrumModule: { type: Type.STRING },
                  unconfirmedFields: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['summary', 'unconfirmedFields'],
              },
              commercialDescription: { type: Type.STRING },
              technicalDescription: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              instagramCaption: { type: Type.STRING },
              mercadoLivreDescription: { type: Type.STRING },
              olxDescription: { type: Type.STRING },
              facebookMarketplaceDescription: { type: Type.STRING },
              seoKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              optimizedTitles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              verificationNotice: { type: Type.STRING },
            },
            required: [
              'preliminaryIdentification',
              'suggestedCategory',
              'suggestedSubcategory',
              'technicalSpecs',
              'commercialDescription',
              'technicalDescription',
              'highlights',
              'instagramCaption',
              'mercadoLivreDescription',
              'olxDescription',
              'facebookMarketplaceDescription',
              'seoKeywords',
              'optimizedTitles',
              'verificationNotice',
            ],
          },
        },
      });

      const parsed = JSON.parse((structuredResponse.text || '{}').trim());
      res.json({
        ok: true,
        result: parsed,
        sources,
        researchSummary: researchText,
      });
    } catch (error) {
      console.error('Gemini smart-catalog error:', error);
      const message = error instanceof Error ? error.message : 'Erro ao consultar a inteligência artificial.';
      res.status(502).json({
        ok: false,
        error: `Falha na análise com IA: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JM Drums ABC server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
