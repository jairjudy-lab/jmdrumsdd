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
  app.use(express.json({ limit: '28mb' }));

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

  app.post('/api/ai/identify-drum', async (req, res) => {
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
      images?: unknown;
      adminContext?: {
        adminNotes?: unknown;
        knownBrand?: unknown;
        knownModel?: unknown;
        knownMeasurements?: unknown;
        extraContext?: unknown;
      };
      previousResultSummary?: unknown;
      deepenResearch?: unknown;
      focusInstructions?: unknown;
      internalReferences?: unknown;
    };

    const rawImages = Array.isArray(body.images) ? body.images.slice(0, 10) : [];
    const labeledImageParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];
    const rawInlineParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
    const imageSummaryLines: string[] = [];

    for (const img of rawImages) {
      if (
        img &&
        typeof img === 'object' &&
        typeof (img as { mimeType?: unknown }).mimeType === 'string' &&
        typeof (img as { data?: unknown }).data === 'string'
      ) {
        const mimeType = (img as { mimeType: string }).mimeType;
        const data = (img as { data: string }).data;
        const angleTag =
          typeof (img as { angleTag?: unknown }).angleTag === 'string'
            ? (img as { angleTag: string }).angleTag.trim().slice(0, 100)
            : 'Ângulo não especificado';
        const note =
          typeof (img as { note?: unknown }).note === 'string'
            ? (img as { note: string }).note.trim().slice(0, 240)
            : '';
        const isPrimary = Boolean((img as { isPrimary?: unknown }).isPrimary);

        if (ALLOWED_IMAGE_MIMES.has(mimeType) && data.length > 20 && data.length <= 4_500_000) {
          const label = `Foto ${rawInlineParts.length + 1}${isPrimary ? ' (Principal)' : ''} | Tipo/Ângulo: ${angleTag}${note ? ` | Nota do admin: ${note}` : ''}`;
          imageSummaryLines.push(label);
          labeledImageParts.push({ text: `[${label}]` });
          labeledImageParts.push({ inlineData: { mimeType, data } });
          rawInlineParts.push({ inlineData: { mimeType, data } });
        }
      }
    }

    if (rawInlineParts.length === 0) {
      res.status(400).json({
        ok: false,
        error: 'Envie ao menos uma fotografia válida (JPEG, PNG ou WEBP) para iniciar a identificação.',
      });
      return;
    }

    const ctxObj = body.adminContext && typeof body.adminContext === 'object' ? body.adminContext : {};
    const adminNotes = typeof ctxObj.adminNotes === 'string' ? ctxObj.adminNotes.trim().slice(0, 2500) : '';
    const knownBrand = typeof ctxObj.knownBrand === 'string' ? ctxObj.knownBrand.trim().slice(0, 120) : '';
    const knownModel = typeof ctxObj.knownModel === 'string' ? ctxObj.knownModel.trim().slice(0, 160) : '';
    const knownMeasurements =
      typeof ctxObj.knownMeasurements === 'string' ? ctxObj.knownMeasurements.trim().slice(0, 400) : '';
    const extraContext = typeof ctxObj.extraContext === 'string' ? ctxObj.extraContext.trim().slice(0, 1000) : '';
    const previousResultSummary =
      typeof body.previousResultSummary === 'string' ? body.previousResultSummary.trim().slice(0, 4000) : '';
    const deepenResearch = Boolean(body.deepenResearch);
    const focusInstructions =
      typeof body.focusInstructions === 'string' ? body.focusInstructions.trim().slice(0, 1000) : '';

    const rawRefs = Array.isArray(body.internalReferences) ? body.internalReferences.slice(0, 12) : [];
    const internalRefLines = rawRefs
      .map((r) => {
        if (!r || typeof r !== 'object') return '';
        const rec = r as {
          approvedBrand?: unknown;
          approvedModel?: unknown;
          approvedSeries?: unknown;
          approvedYear?: unknown;
          correctionNotes?: unknown;
        };
        const b = typeof rec.approvedBrand === 'string' ? rec.approvedBrand.trim() : '';
        const m = typeof rec.approvedModel === 'string' ? rec.approvedModel.trim() : '';
        const s = typeof rec.approvedSeries === 'string' ? rec.approvedSeries.trim() : '';
        const y = typeof rec.approvedYear === 'string' ? rec.approvedYear.trim() : '';
        const n = typeof rec.correctionNotes === 'string' ? rec.correctionNotes.trim() : '';
        if (!b && !m) return '';
        return `- ${b} ${m}${s ? ` (${s})` : ''}${y ? ` [${y}]` : ''}${n ? `: ${n}` : ''}`;
      })
      .filter(Boolean);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const investigationPrompt = `Você é um especialista internacional sênior em identificação visual, organologia histórica, construção de cascos e catalogação técnica de baterias acústicas, baterias eletrônicas, caixas e instrumentos vintage para a loja JM Drums ABC (Brasil).

Analise TODAS as ${rawInlineParts.length} fotografias anexadas EM CONJUNTO como evidências de um único instrumento (ou conjunto principal em destaque).

=== MAPA DAS FOTOGRAFIAS ===
${imageSummaryLines.join('\n')}

=== INFORMAÇÕES DO ADMINISTRADOR ===
- Marca informada (se houver): ${knownBrand || 'Não informada'}
- Modelo/Série informado (se houver): ${knownModel || 'Não informado'}
- Medidas físicas informadas pelo admin: ${knownMeasurements || 'Nenhuma medida física confirmada'}
- Observações e notas da investigação: ${adminNotes || 'Nenhuma'}
- Contexto adicional / correções: ${extraContext || 'Nenhum'}
${deepenResearch ? '- MODO APROFUNDAMENTO DE PESQUISA ATIVADO: Realize busca web adicional em catálogos de época, arquivos de números de série, fóruns especializados e especificações oficiais de fabricantes para eliminar dúvidas e comparar hipóteses.' : ''}
${focusInstructions ? `- Direcionamento específico desta rodada: ${focusInstructions}` : ''}
${previousResultSummary ? `\n=== INVESTIGAÇÃO ANTERIOR (CRUZAR COM NOVAS EVIDÊNCIAS) ===\n${previousResultSummary}` : ''}
${internalRefLines.length > 0 ? `\n=== REFERÊNCIAS INTERNAS ANTERIORES DA JM DRUMS ABC (APENAS APOIO, NÃO É RETREINAMENTO) ===\n${internalRefLines.join('\n')}` : ''}

=== REGRAS OBRIGATÓRIAS DE INVESTIGAÇÃO E INTEGRIDADE ===
1. ESCOPO DE MARCAS: Conhecimento completo de Pearl, Tama, Yamaha, DW, PDP, Sonor, Ludwig, Gretsch, Premier, Mapex, Rogers, Slingerland, Gibraltar, Odery, Nagano, Michael, Pinguim, Gope, Caramuru, Taiko, RMV e quaisquer outros fabricantes nacionais ou internacionais, novos ou vintage. Nunca se restrinja a marcas pré-cadastradas.
2. INSPEÇÃO VISUAL CRITERIOSA: Examine individualmente e cruze todas as evidências antes de concluir:
   - Plaquetas (badges), formato, fixação, ilhós de respiro e texto exato legível.
   - Tipografia e evolução histórica das logomarcas.
   - Números de série ou códigos internos visíveis.
   - Formato das canoas (lugs), pontes, parafusos de afinação e contagem de afinações por lado.
   - Aros (triple flange, die-cast, madeira, garras de bumbo e presilhas).
   - Sistemas de suspensão e tom holders (tipo L-rod, tubo 7/8", Star-Cast, RIMS, YESS, OptiMount, etc.).
   - Pés do bumbo, pés do surdo, automático da caixa.
   - Revestimentos (wraps), sparkles, laqueados, veios visíveis da madeira.
   - Interior dos cascos, cor/textura das lâminas, bordas (bearing edges), anéis de reforço e etiquetas internas.
   - Módulo eletrônico e pads, caso seja eletrônica.
   - Textos ou marcas d'água na foto NÃO são prova de autenticidade do casco; e NUNCA identifique o instrumento apenas pela logomarca na pele frontal do bumbo, pois peles são frequentemente substituídas! Se a pele frontal for a única pista ou divergir das canoas/plaquetas, emita alerta explícito.
3. MEDIDAS E ESPECIFICAÇÕES:
   - NUNCA deduza medidas exatas em polegadas apenas pela perspectiva fotográfica! Informe que toda medida em polegadas exige confirmação física com trena, a menos que o administrador tenha informado nas notas acima. Quando não confirmadas, estime no máximo como faixa/provável com "A confirmar" e requiresMeasurementConfirmation: true.
   - Seja transparente sobre o nível de confiança de cada dado: CONFIRMADO, ALTA CONFIANÇA, PROVÁVEL, A CONFIRMAR ou NÃO IDENTIFICADO.
   - Classifique a origem de cada informação: "Observado nas fotografias", "Encontrado em documentos", "Inferido pela IA" ou "Informado pelo administrador".
4. ORIGINALIDADE E CONSERVAÇÃO:
   - Diferencie o que está presente nas fotos do que seria a configuração original de fábrica.
   - Aponte suspeitas de peças trocadas, ferragens de outra marca, furos extras, revestimentos refeitos, oxidação, desgaste de cromo, bolhas/trincas ou peças faltantes.
   - Sempre inclua ressalva clara de que a análise visual não substitui inspeção física e não constitui certificado de autenticidade.
5. PESQUISA EXTERNA FUNDAMENTADA:
   - Use Google Search prioritariamente em sites oficiais dos fabricantes, catálogos originais de época, manuais técnicos, arquivos de números de série, fóruns de colecionadores e documentação especializada.
   - NUNCA invente URLs ou simule resultados de busca. Relate apenas fontes e evidências realmente encontradas.
6. IDIOMA E FORMATO: Português do Brasil, polegadas (") para medidas, rigor técnico e comercial para loja especializada.`;

      const researchResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [...labeledImageParts, { text: investigationPrompt }] },
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const researchText = researchResponse.text || '';
      const rawChunks = researchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const consultedSources: Array<{ title: string; uri: string; year?: string; evidenceUsed?: string }> = [];
      const seenUris = new Set<string>();

      for (const chunk of rawChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          consultedSources.push({
            title: (web.title || web.uri).slice(0, 180),
            uri: web.uri.slice(0, 500),
          });
        }
      }

      const sourceListForPrompt =
        consultedSources.length > 0
          ? consultedSources.map((s, i) => `${i + 1}. ${s.title} — ${s.uri}`).join('\n')
          : 'Nenhuma fonte web retornada automaticamente pela busca nesta execução.';

      const identifiedFieldSchema = {
        type: Type.OBJECT,
        properties: {
          value: { type: Type.STRING },
          confidence: {
            type: Type.STRING,
            enum: ['CONFIRMADO', 'ALTA CONFIANÇA', 'PROVÁVEL', 'A CONFIRMAR', 'NÃO IDENTIFICADO'],
          },
          sourceType: {
            type: Type.STRING,
            enum: [
              'Observado nas fotografias',
              'Encontrado em documentos',
              'Inferido pela IA',
              'Informado pelo administrador',
            ],
          },
          evidence: { type: Type.STRING },
        },
        required: ['value', 'confidence', 'sourceType', 'evidence'],
      };

      const extractionPrompt = `Com base EXCLUSIVAMENTE nas fotografias anexadas, nas informações do administrador, no dossiê de análise abaixo e nas fontes reais retornadas pela busca web, gere o JSON estruturado completo de identificação para a JM Drums ABC.

REGRAS CRÍTICAS PARA O JSON:
1. Idioma: Português do Brasil. Slogan (quando aplicável em anúncios): "Aqui, literalmente, você encontra as melhores oportunidades." Instagram: @jmdrumsabc.
2. Categorias comerciais válidas: ${VALID_CATEGORIES.join(' | ')}.
3. Se houver dúvida entre modelos ou anos, forneça até 3 hipóteses ordenadas por probabilidade em "hypotheses".
4. Em "drumConfigurations", liste cada tambor identificado nas fotos (Bumbo, Tom 1, Tom 2, Surdo, Caixa, etc.) e marque requiresMeasurementConfirmation: true sempre que o diâmetro/profundidade não tiver sido confirmado fisicamente pelo administrador.
5. Em "visualReferences.items", só inclua links presentes nas FONTES REAIS RETORNADAS PELA BUSCA abaixo. NUNCA invente ou fabrique URLs. Se não houver URL de referência visual verificada, deixe items vazio [] e explique em searchNotes.
6. Em "originalityAssessment.authenticityDisclaimer", deixe explícito que a avaliação fotográfica não substitui inspeção física presencial nem constitui certificado oficial de autenticidade.
7. Nunca use a pele frontal do bumbo isoladamente como prova de marca/modelo do casco.

=== FONTES REAIS RETORNADAS PELA BUSCA ===
${sourceListForPrompt}

=== DOSSIÊ DA ANÁLISE VISUAL E PESQUISA ===
${researchText}`;

      const structuredResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [...labeledImageParts, { text: extractionPrompt }] },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              instrumentKind: {
                type: Type.STRING,
                enum: ['Acústica', 'Eletrônica', 'Caixa / Avulso', 'Vintage / Híbrido'],
              },
              identification: {
                type: Type.OBJECT,
                properties: {
                  manufacturer: identifiedFieldSchema,
                  brand: identifiedFieldSchema,
                  model: identifiedFieldSchema,
                  series: identifiedFieldSchema,
                  manufacturerCode: identifiedFieldSchema,
                  originCountry: identifiedFieldSchema,
                  probableYear: identifiedFieldSchema,
                  decade: identifiedFieldSchema,
                  productionPeriod: identifiedFieldSchema,
                  commercialCategory: identifiedFieldSchema,
                  instrumentLevel: identifiedFieldSchema,
                  originalColor: identifiedFieldSchema,
                  commercialFinishName: identifiedFieldSchema,
                  serialNumber: identifiedFieldSchema,
                  historicalContext: { type: Type.STRING },
                  differentiatingFeatures: { type: Type.STRING },
                },
                required: [
                  'manufacturer',
                  'brand',
                  'model',
                  'series',
                  'manufacturerCode',
                  'originCountry',
                  'probableYear',
                  'decade',
                  'productionPeriod',
                  'commercialCategory',
                  'instrumentLevel',
                  'originalColor',
                  'commercialFinishName',
                  'serialNumber',
                  'historicalContext',
                  'differentiatingFeatures',
                ],
              },
              hypotheses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rank: { type: Type.NUMBER },
                    brand: { type: Type.STRING },
                    model: { type: Type.STRING },
                    series: { type: Type.STRING },
                    period: { type: Type.STRING },
                    confidence: {
                      type: Type.STRING,
                      enum: ['CONFIRMADO', 'ALTA CONFIANÇA', 'PROVÁVEL', 'A CONFIRMAR', 'NÃO IDENTIFICADO'],
                    },
                    keyDifferences: { type: Type.STRING },
                    supportingEvidence: { type: Type.STRING },
                  },
                  required: [
                    'rank',
                    'brand',
                    'model',
                    'series',
                    'period',
                    'confidence',
                    'keyDifferences',
                    'supportingEvidence',
                  ],
                },
              },
              visualEvidences: {
                type: Type.OBJECT,
                properties: {
                  badgesAndLogos: { type: Type.STRING },
                  serialObservation: { type: Type.STRING },
                  lugsAndTuning: { type: Type.STRING },
                  hoopsAndClaws: { type: Type.STRING },
                  mountsAndSuspension: { type: Type.STRING },
                  spursAndLegs: { type: Type.STRING },
                  finishAndWrap: { type: Type.STRING },
                  shellInteriorAndEdges: { type: Type.STRING },
                  airVentsAndReRings: { type: Type.STRING },
                  bassDrumHeadWarning: { type: Type.STRING },
                },
                required: [
                  'badgesAndLogos',
                  'serialObservation',
                  'lugsAndTuning',
                  'hoopsAndClaws',
                  'mountsAndSuspension',
                  'spursAndLegs',
                  'finishAndWrap',
                  'shellInteriorAndEdges',
                  'airVentsAndReRings',
                  'bassDrumHeadWarning',
                ],
              },
              shellConstruction: {
                type: Type.OBJECT,
                properties: {
                  woodOrMaterial: identifiedFieldSchema,
                  woodCombination: identifiedFieldSchema,
                  pliesCount: identifiedFieldSchema,
                  shellThickness: identifiedFieldSchema,
                  reinforcementRings: identifiedFieldSchema,
                  bearingEdgeType: identifiedFieldSchema,
                  constructionProcess: identifiedFieldSchema,
                  interiorFinish: identifiedFieldSchema,
                  exteriorFinish: identifiedFieldSchema,
                },
                required: [
                  'woodOrMaterial',
                  'woodCombination',
                  'pliesCount',
                  'shellThickness',
                  'reinforcementRings',
                  'bearingEdgeType',
                  'constructionProcess',
                  'interiorFinish',
                  'exteriorFinish',
                ],
              },
              drumConfigurations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    pieceType: { type: Type.STRING },
                    diameter: { type: Type.STRING },
                    depth: { type: Type.STRING },
                    tuningLugs: { type: Type.STRING },
                    hoopType: { type: Type.STRING },
                    lugType: { type: Type.STRING },
                    material: { type: Type.STRING },
                    mountingSystem: { type: Type.STRING },
                    headType: { type: Type.STRING },
                    specialNotes: { type: Type.STRING },
                    confidence: {
                      type: Type.STRING,
                      enum: ['CONFIRMADO', 'ALTA CONFIANÇA', 'PROVÁVEL', 'A CONFIRMAR', 'NÃO IDENTIFICADO'],
                    },
                    requiresMeasurementConfirmation: { type: Type.BOOLEAN },
                  },
                  required: [
                    'pieceType',
                    'diameter',
                    'depth',
                    'tuningLugs',
                    'hoopType',
                    'lugType',
                    'material',
                    'mountingSystem',
                    'headType',
                    'specialNotes',
                    'confidence',
                    'requiresMeasurementConfirmation',
                  ],
                },
              },
              hardwareAndComponents: {
                type: Type.OBJECT,
                properties: {
                  suspensionSystem: { type: Type.STRING },
                  tomHolders: { type: Type.STRING },
                  bassDrumSpurs: { type: Type.STRING },
                  floorTomLegs: { type: Type.STRING },
                  clawsAndRods: { type: Type.STRING },
                  hoopsMaterial: { type: Type.STRING },
                  snareThrowOffAndWires: { type: Type.STRING },
                  clampsPedalsStands: { type: Type.STRING },
                  electronicModuleAndPads: { type: Type.STRING },
                  observedInPhotos: { type: Type.ARRAY, items: { type: Type.STRING } },
                  originalFactoryConfiguration: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'suspensionSystem',
                  'tomHolders',
                  'bassDrumSpurs',
                  'floorTomLegs',
                  'clawsAndRods',
                  'hoopsMaterial',
                  'snareThrowOffAndWires',
                  'clampsPedalsStands',
                  'electronicModuleAndPads',
                  'observedInPhotos',
                  'originalFactoryConfiguration',
                ],
              },
              originalityAssessment: {
                type: Type.OBJECT,
                properties: {
                  classification: {
                    type: Type.STRING,
                    enum: [
                      'Aparentemente original',
                      'Predominantemente original',
                      'Parcialmente original',
                      'Restaurada',
                      'Modificada',
                      'Não foi possível determinar',
                    ],
                  },
                  originalComponents: { type: Type.ARRAY, items: { type: Type.STRING } },
                  replacedOrNonOriginalComponents: { type: Type.ARRAY, items: { type: Type.STRING } },
                  otherBrandHardware: { type: Type.STRING },
                  nonOriginalWrapOrFinish: { type: Type.STRING },
                  extraHolesOrStructuralChanges: { type: Type.STRING },
                  previousRestorationsOrAdaptations: { type: Type.STRING },
                  missingParts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  visualJustification: { type: Type.STRING },
                  authenticityDisclaimer: { type: Type.STRING },
                },
                required: [
                  'classification',
                  'originalComponents',
                  'replacedOrNonOriginalComponents',
                  'otherBrandHardware',
                  'nonOriginalWrapOrFinish',
                  'extraHolesOrStructuralChanges',
                  'previousRestorationsOrAdaptations',
                  'missingParts',
                  'visualJustification',
                  'authenticityDisclaimer',
                ],
              },
              conditionAssessment: {
                type: Type.OBJECT,
                properties: {
                  classification: {
                    type: Type.STRING,
                    enum: [
                      'Excelente',
                      'Muito bom',
                      'Bom',
                      'Regular',
                      'Necessita manutenção',
                      'Necessita restauração',
                    ],
                  },
                  visibleSigns: {
                    type: Type.OBJECT,
                    properties: {
                      oxidationAndCorrosion: { type: Type.STRING },
                      scratchesAndChromeWear: { type: Type.STRING },
                      wrapPeelingOrCracks: { type: Type.STRING },
                      dentsAndMissingParts: { type: Type.STRING },
                      headWear: { type: Type.STRING },
                      shellDamageRisk: { type: Type.STRING },
                    },
                    required: [
                      'oxidationAndCorrosion',
                      'scratchesAndChromeWear',
                      'wrapPeelingOrCracks',
                      'dentsAndMissingParts',
                      'headWear',
                      'shellDamageRisk',
                    ],
                  },
                  physicalInspectionRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['classification', 'visibleSigns', 'physicalInspectionRequired'],
              },
              followUpInvestigation: {
                type: Type.OBJECT,
                properties: {
                  needsMoreInfo: { type: Type.BOOLEAN },
                  summaryReason: { type: Type.STRING },
                  requestedPhotosAndData: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['needsMoreInfo', 'summaryReason', 'requestedPhotosAndData'],
              },
              visualReferences: {
                type: Type.OBJECT,
                properties: {
                  searchNotes: { type: Type.STRING },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        referenceType: { type: Type.STRING },
                        yearOrPeriod: { type: Type.STRING },
                        sourceUrl: { type: Type.STRING },
                        comparisonNotes: { type: Type.STRING },
                      },
                      required: ['title', 'referenceType', 'yearOrPeriod', 'sourceUrl', 'comparisonNotes'],
                    },
                  },
                },
                required: ['searchNotes', 'items'],
              },
              commercialContent: {
                type: Type.OBJECT,
                properties: {
                  commercialTitle: { type: Type.STRING },
                  shortDescription: { type: Type.STRING },
                  fullTechnicalDescription: { type: Type.STRING },
                  historicalContext: { type: Type.STRING },
                  highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                  salesArguments: { type: Type.ARRAY, items: { type: Type.STRING } },
                  instagramCaption: { type: Type.STRING },
                  mercadoLivreAd: { type: Type.STRING },
                  olxAd: { type: Type.STRING },
                  facebookMarketplaceAd: { type: Type.STRING },
                  catalogSpecSummary: { type: Type.STRING },
                },
                required: [
                  'commercialTitle',
                  'shortDescription',
                  'fullTechnicalDescription',
                  'historicalContext',
                  'highlights',
                  'salesArguments',
                  'instagramCaption',
                  'mercadoLivreAd',
                  'olxAd',
                  'facebookMarketplaceAd',
                  'catalogSpecSummary',
                ],
              },
            },
            required: [
              'instrumentKind',
              'identification',
              'hypotheses',
              'visualEvidences',
              'shellConstruction',
              'drumConfigurations',
              'hardwareAndComponents',
              'originalityAssessment',
              'conditionAssessment',
              'followUpInvestigation',
              'visualReferences',
              'commercialContent',
            ],
          },
        },
      });

      const parsed = JSON.parse((structuredResponse.text || '{}').trim()) as {
        visualReferences?: { searchNotes?: string; items?: Array<{ sourceUrl?: string }> };
      };

      // Filter visualReferences.items so only genuine URLs from grounded sources (or valid http URLs returned in search) remain
      if (parsed.visualReferences?.items && Array.isArray(parsed.visualReferences.items)) {
        const groundedSet = new Set(consultedSources.map((s) => s.uri));
        parsed.visualReferences.items = parsed.visualReferences.items.filter(
          (item) => typeof item.sourceUrl === 'string' && groundedSet.has(item.sourceUrl)
        );
        if (consultedSources.length === 0 && parsed.visualReferences.items.length === 0) {
          parsed.visualReferences.searchNotes =
            parsed.visualReferences.searchNotes ||
            'Nenhuma referência visual externa foi retornada pela busca nesta execução. Use "Aprofundar pesquisa" ou adicione mais ângulos (badge, número de série, interior) para nova busca.';
        }
      }

      res.json({
        ok: true,
        result: parsed,
        consultedSources,
        searchEnabled: consultedSources.length > 0,
      });
    } catch (error) {
      console.error('Gemini identify-drum error:', error);
      const message = error instanceof Error ? error.message : 'Erro ao consultar a inteligência artificial.';
      res.status(502).json({
        ok: false,
        error: `Falha na identificação visual com IA: ${message}`,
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
