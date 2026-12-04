import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  FolderOpen,
  History,
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  SHOWROOM_ROOMS,
  createEmptyDynamicSpecs,
  formatDateBR,
  generateProductSKU,
  slugify,
} from '../../constants/initialData';
import { auth } from '../../lib/firebase';
import {
  deleteAIInvestigation,
  getMediaAsset,
  saveAIInvestigation,
  saveAIReferenceCorrection,
  saveMediaAsset,
  saveManufacturer,
  saveProductWithInternal,
  subscribeAIInvestigations,
  subscribeAIReferenceCorrections,
  updateMediaAssetProcessed,
} from '../../services/catalogService';
import type {
  AIInvestigation,
  AIReferenceCorrection,
  Category,
  ConsultedSource,
  DrumIdentificationResult,
  IdentifyDrumResponse,
  Manufacturer,
  ProductCondition,
  StoreSettings,
} from '../../types/catalog';
import { IMAGE_ANGLE_TAGS } from '../../types/catalog';
import {
  compressBlobToDataUrl,
  createCompactThumbnail,
  extractBase64Payload,
  fetchUrlAsBlob,
  stripUndefinedDeep,
} from '../../utils/imageProcessing';
import {
  DrumIdentifierResultsView,
  type RegistrationDraftState,
  type UploadedEvidencePhoto,
} from './DrumIdentifierResultsView';

interface DrumIdentifierPanelProps {
  categories: Category[];
  manufacturers: Manufacturer[];
  settings: StoreSettings;
  onProductSaved?: (productId: string, published: boolean) => void;
}

export const DrumIdentifierPanel: React.FC<DrumIdentifierPanelProps> = ({
  categories,
  manufacturers,
  settings,
  onProductSaved,
}) => {
  const [investigations, setInvestigations] = useState<AIInvestigation[]>([]);
  const [refCorrections, setRefCorrections] = useState<AIReferenceCorrection[]>([]);
  const [activeInvestigationId, setActiveInvestigationId] = useState<string | null>(null);
  const [investigationTitle, setInvestigationTitle] = useState('Nova investigação de bateria');
  const [linkedProductId, setLinkedProductId] = useState('');

  const [photos, setPhotos] = useState<UploadedEvidencePhoto[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [knownBrand, setKnownBrand] = useState('');
  const [knownModel, setKnownModel] = useState('');
  const [knownMeasurements, setKnownMeasurements] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [followUpAnswer, setFollowUpAnswer] = useState('');

  const [result, setResult] = useState<DrumIdentificationResult | null>(null);
  const [consultedSources, setConsultedSources] = useState<ConsultedSource[]>([]);
  const [searchEnabled, setSearchEnabled] = useState(false);
  const [researchHistory, setResearchHistory] = useState<
    Array<{ timestamp: string; action: string; summary: string }>
  >([]);

  const [registration, setRegistration] = useState<RegistrationDraftState>({
    sku: generateProductSKU(settings.skuPrefix, 'bat'),
    categoryId: categories[0]?.id || '',
    condition: 'Seminova',
    salePrice: 0,
    acquisitionValue: 0,
    stockQty: 1,
    showroomRoom: settings.showroomRooms?.[0] || SHOWROOM_ROOMS[0],
    isVintage: false,
    isProInstrument: false,
  });

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [refsDrawerOpen, setRefsDrawerOpen] = useState(false);

  // Non-destructive light/contrast/crop editor for uploaded investigation photos
  const [editingPhoto, setEditingPhoto] = useState<UploadedEvidencePhoto | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [cropZoom, setCropZoom] = useState(1);
  const [savingPhotoEdit, setSavingPhotoEdit] = useState(false);
  const editCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubInv = subscribeAIInvestigations(setInvestigations);
    const unsubRefs = subscribeAIReferenceCorrections(setRefCorrections);
    return () => {
      unsubInv();
      unsubRefs();
    };
  }, []);

  useEffect(() => {
    if (!registration.categoryId && categories.length > 0) {
      setRegistration((prev) => ({ ...prev, categoryId: categories[0].id }));
    }
  }, [categories, registration.categoryId]);

  useEffect(() => {
    if (!editingPhoto || !editCanvasRef.current) return;
    const canvas = editCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%)`;
      const drawW = w * cropZoom;
      const drawH = h * cropZoom;
      ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      ctx.restore();
    };
    img.src = editingPhoto.originalDataUrl;
  }, [editingPhoto, brightness, contrast, saturate, cropZoom]);

  const handleSavePhotoAdjustment = async () => {
    if (!editingPhoto || !editCanvasRef.current) return;
    setSavingPhotoEdit(true);
    try {
      let quality = 0.86;
      let out = editCanvasRef.current.toDataURL('image/webp', quality);
      if (!out.startsWith('data:image/webp')) {
        out = editCanvasRef.current.toDataURL('image/jpeg', quality);
      }
      while (out.length > 680000 && quality > 0.4) {
        quality -= 0.1;
        out = editCanvasRef.current.toDataURL('image/jpeg', quality);
      }
      await updateMediaAssetProcessed(
        editingPhoto.mediaId,
        out,
        editCanvasRef.current.width,
        editCanvasRef.current.height
      );
      setPhotos((prev) =>
        prev.map((p) => (p.mediaId === editingPhoto.mediaId ? { ...p, dataUrl: out } : p))
      );
      setEditingPhoto(null);
    } finally {
      setSavingPhotoEdit(false);
    }
  };

  const handleRestoreOriginalPhoto = async (photo: UploadedEvidencePhoto) => {
    setSavingPhotoEdit(true);
    try {
      await updateMediaAssetProcessed(photo.mediaId, photo.originalDataUrl);
      setPhotos((prev) =>
        prev.map((p) => (p.mediaId === photo.mediaId ? { ...p, dataUrl: photo.originalDataUrl } : p))
      );
      setEditingPhoto(null);
    } finally {
      setSavingPhotoEdit(false);
    }
  };

  const ingestBlobs = async (
    entries: Array<{ blob: Blob; filename: string; defaultAngle?: string }>
  ) => {
    setUploadingPhotos(true);
    setStatusBanner(null);
    try {
      const added: UploadedEvidencePhoto[] = [];
      for (const entry of entries) {
        if (!entry.blob.type.startsWith('image/')) continue;
        const compressed = await compressBlobToDataUrl(entry.blob);
        const mediaId = await saveMediaAsset({
          filename: entry.filename,
          mimeType: compressed.mimeType,
          originalDataUrl: compressed.dataUrl,
          processedDataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          isLogo: false,
        });
        added.push({
          mediaId,
          filename: entry.filename,
          dataUrl: compressed.dataUrl,
          originalDataUrl: compressed.dataUrl,
          angleTag: entry.defaultAngle || 'Vista frontal completa',
          note: '',
          isPrimary: false,
        });
      }
      setPhotos((prev) => {
        const merged = [...prev, ...added];
        if (merged.length > 0 && !merged.some((p) => p.isPrimary)) {
          merged[0] = { ...merged[0], isPrimary: true };
        }
        return merged;
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao processar e enviar fotografias.',
      });
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleFilesInput = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    await ingestBlobs(
      Array.from(fileList).map((f) => ({
        blob: f,
        filename: f.name,
      }))
    );
  };

  const handleLoadShowroomSample = async (preset: 'tama' | 'michael') => {
    setStatusBanner(null);
    try {
      if (preset === 'michael') {
        const blob = await fetchUrlAsBlob('/assets/aistudio/mac4_-_Copia_52ef4f56.jpg');
        await ingestBlobs([
          {
            blob,
            filename: 'showroom-amostra-kit-laranja.jpg',
            defaultAngle: 'Vista frontal completa',
          },
        ]);
      } else {
        const b1 = await fetchUrlAsBlob('/assets/aistudio/videoframe_18397_-_Copia_3fa1ebb6.png');
        const b2 = await fetchUrlAsBlob('/assets/aistudio/jm3_-_Copia_0731fd23.jpg');
        await ingestBlobs([
          {
            blob: b1,
            filename: 'showroom-amostra-bumbo-mount.png',
            defaultAngle: 'Sistema de suspensão',
          },
          {
            blob: b2,
            filename: 'showroom-amostra-badge.jpg',
            defaultAngle: 'Plaqueta de identificação (badge)',
          },
        ]);
      }
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha ao carregar imagens de teste.',
      });
    }
  };

  const resolveCategoryMatch = (suggestedCategory: string): Category | undefined => {
    const norm = slugify(suggestedCategory || '');
    return (
      categories.find((c) => slugify(c.name) === norm) ||
      categories.find((c) => slugify(c.name).includes(norm) || norm.includes(slugify(c.name))) ||
      categories[0]
    );
  };

  const mapConditionFromAI = (resultData: DrumIdentificationResult): ProductCondition => {
    const level = (resultData.identification.instrumentLevel.value || '').toLowerCase();
    const cond = (resultData.conditionAssessment.classification || '').toLowerCase();
    if (level.includes('vintage') || resultData.originalityAssessment.classification === 'Restaurada') {
      return resultData.originalityAssessment.classification === 'Restaurada' ? 'Restaurada' : 'Vintage';
    }
    if (cond === 'excelente' || cond === 'muito bom') return 'Seminova';
    return 'Usada';
  };

  const persistInvestigationSnapshot = async (
    status: AIInvestigation['status'],
    nextResult: DrumIdentificationResult | null,
    nextSources: ConsultedSource[],
    nextHistory: Array<{ timestamp: string; action: string; summary: string }>,
    productIdOverride?: string
  ): Promise<string> => {
    const primary = photos.find((p) => p.isPrimary) || photos[0];
    const autoTitle = nextResult
      ? `${nextResult.identification.brand.value || ''} ${nextResult.identification.model.value || ''}`.trim()
      : '';
    const title = (autoTitle || investigationTitle || 'Investigação JM Drums ABC').slice(0, 200);
    setInvestigationTitle(title);

    const payload = stripUndefinedDeep({
      id: activeInvestigationId || '',
      title,
      status,
      imageIds: photos.map((p) => p.mediaId),
      imageTags: photos.map((p) => ({
        mediaId: p.mediaId,
        angleTag: p.angleTag,
        note: p.note || '',
        isPrimary: p.isPrimary,
      })),
      primaryImageId: primary?.mediaId || '',
      adminNotes: [
        knownBrand && `Marca informada: ${knownBrand}`,
        knownModel && `Modelo informado: ${knownModel}`,
        knownMeasurements && `Medidas confirmadas: ${knownMeasurements}`,
        adminNotes,
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 3000),
      analysisResult: nextResult || undefined,
      consultedSources: nextSources,
      researchHistory: nextHistory,
      adminCorrections: {
        knownBrand,
        knownModel,
        knownMeasurements,
        followUpAnswer,
      },
      linkedProductId: productIdOverride ?? linkedProductId ?? '',
    });

    const savedId = await saveAIInvestigation(payload, !activeInvestigationId);
    setActiveInvestigationId(savedId);
    return savedId;
  };

  const runIdentification = async (deepenResearch: boolean, focusInstructions = '') => {
    if (photos.length === 0) {
      setStatusBanner({
        type: 'err',
        text: 'Envie ou capture ao menos uma fotografia antes de iniciar a análise.',
      });
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setStatusBanner({ type: 'err', text: 'Sessão expirada. Faça login novamente.' });
      return;
    }

    setBusyAction('analyze');
    setStatusBanner(null);

    try {
      const token = await user.getIdToken();
      const imagePayloads = photos
        .slice(0, 10)
        .map((p) => {
          const parsed = extractBase64Payload(p.dataUrl);
          if (!parsed) return null;
          return {
            mimeType: parsed.mimeType,
            data: parsed.data,
            angleTag: p.angleTag,
            note: p.note,
            isPrimary: p.isPrimary,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const previousSummary = result
        ? `Marca anterior: ${result.identification.brand.value} (${result.identification.brand.confidence}) | Modelo: ${result.identification.model.value} | Série: ${result.identification.series.value} | Ano: ${result.identification.probableYear.value} | Casco: ${result.shellConstruction.woodOrMaterial.value}`
        : '';

      const response = await fetch('/api/ai/identify-drum', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          images: imagePayloads,
          adminContext: {
            adminNotes,
            knownBrand,
            knownModel,
            knownMeasurements,
            extraContext: followUpAnswer,
          },
          previousResultSummary: previousSummary,
          deepenResearch,
          focusInstructions,
          internalReferences: refCorrections.slice(0, 10),
        }),
      });

      const data = (await response.json()) as IdentifyDrumResponse;
      if (!response.ok || !data.ok || !data.result) {
        throw new Error(data.error || 'Falha ao identificar bateria com IA.');
      }

      const nextResult = data.result;
      const nextSources = data.consultedSources || [];
      setResult(nextResult);
      setConsultedSources(nextSources);
      setSearchEnabled(Boolean(data.searchEnabled));

      // Update registration defaults on first result (or sync category/SKU if untouched)
      const matchedCat = resolveCategoryMatch(nextResult.identification.commercialCategory.value);
      setRegistration((prev) => ({
        ...prev,
        categoryId: matchedCat?.id || prev.categoryId,
        sku: prev.sku || generateProductSKU(settings.skuPrefix, matchedCat?.slug || 'bat'),
        condition: mapConditionFromAI(nextResult),
        isVintage:
          (nextResult.identification.instrumentLevel.value || '').toLowerCase().includes('vintage') ||
          nextResult.instrumentKind.includes('Vintage'),
        isProInstrument:
          (nextResult.identification.instrumentLevel.value || '').toLowerCase().includes('profissional'),
      }));

      const nowIso = new Date().toLocaleString('pt-BR');
      const actionLabel = deepenResearch
        ? 'Pesquisa aprofundada'
        : focusInstructions
          ? 'Reanálise com novas evidências'
          : 'Identificação inicial';
      const summaryLine = `${nextResult.identification.brand.value} ${nextResult.identification.model.value} (${nextResult.identification.brand.confidence}) · ${nextSources.length} fonte(s) web`;
      const nextHistory = [
        ...researchHistory,
        { timestamp: nowIso, action: actionLabel, summary: summaryLine },
      ].slice(-30);
      setResearchHistory(nextHistory);

      await persistInvestigationSnapshot('em_investigacao', nextResult, nextSources, nextHistory);
      setStatusBanner({
        type: 'ok',
        text: `${actionLabel} concluída. Revise todos os campos, confirme as medidas físicas e escolha a ação desejada.`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao executar identificação visual.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const buildDynamicSpecsFromResult = (resData: DrumIdentificationResult, category?: Category) => {
    const template = category?.specTemplate || 'acoustic_drums';
    const specs = createEmptyDynamicSpecs(template);

    if (template === 'acoustic_drums' && specs.acoustic) {
      specs.acoustic = {
        ...specs.acoustic,
        drumCount: String(resData.drumConfigurations.length || ''),
        drums: resData.drumConfigurations.map((d, i) => ({
          id: `ai_drum_${Date.now()}_${i}`,
          pieceType: d.pieceType,
          diameterInches: d.diameter,
          depthInches: d.depth,
          notes: d.requiresMeasurementConfirmation
            ? `${d.tuningLugs} (Confirmar medidas)`
            : `${d.tuningLugs}`,
        })),
        woodType: resData.shellConstruction.woodOrMaterial.value,
        pliesCount: resData.shellConstruction.pliesCount.value,
        shellThickness: resData.shellConstruction.shellThickness.value,
        reinforcementRings: resData.shellConstruction.reinforcementRings.value,
        finishType: resData.shellConstruction.exteriorFinish.value,
        lugType: resData.drumConfigurations[0]?.lugType || '',
        hoopType: resData.hardwareAndComponents.hoopsMaterial,
        tuningLugsPerSide: resData.drumConfigurations[0]?.tuningLugs || '',
        suspensionSystem: resData.hardwareAndComponents.suspensionSystem,
        installedHeads: resData.drumConfigurations.map((d) => `${d.pieceType}: ${d.headType}`).join(' · '),
        kitConfiguration:
          resData.hardwareAndComponents.clampsPedalsStands &&
          !resData.hardwareAndComponents.clampsPedalsStands.toLowerCase().includes('não')
            ? 'Kit completo'
            : 'Shellpack',
        includedHardware: resData.hardwareAndComponents.observedInPhotos.join(', '),
      };
    } else if (template === 'snare' && specs.snare) {
      const snareRow = resData.drumConfigurations[0];
      specs.snare = {
        ...specs.snare,
        diameter: snareRow?.diameter || 'A confirmar',
        depth: snareRow?.depth || 'A confirmar',
        shellMaterial: resData.shellConstruction.woodOrMaterial.value,
        thickness: resData.shellConstruction.shellThickness.value,
        tuningLugs: snareRow?.tuningLugs || 'A confirmar',
        hoopType: resData.hardwareAndComponents.hoopsMaterial,
        throwOff: resData.hardwareAndComponents.snareThrowOffAndWires,
        finish: resData.identification.commercialFinishName.value,
      };
    } else if (template === 'electronic_drums' && specs.edrum) {
      specs.edrum = {
        ...specs.edrum,
        moduleModel: resData.hardwareAndComponents.electronicModuleAndPads,
        padsConfig: resData.drumConfigurations.map((d) => d.pieceType).join(', '),
      };
    }
    return specs;
  };

  const handleSaveToCatalog = async (mode: 'draft' | 'approve' | 'publish') => {
    if (!result) return;
    setBusyAction(mode);
    setStatusBanner(null);

    try {
      const category =
        categories.find((c) => c.id === registration.categoryId) || categories[0];
      if (!category) {
        throw new Error('Nenhuma categoria cadastrada no catálogo para vincular este produto.');
      }

      const brandName = (result.identification.brand.value || 'Marca a confirmar').trim();
      const modelName = (result.identification.model.value || 'Modelo a confirmar').trim();

      // Auto-link or create manufacturer record cleanly when confirmed/approved
      let matchedManufacturer = manufacturers.find(
        (m) => m.name.toLowerCase() === brandName.toLowerCase()
      );
      if (!matchedManufacturer && mode !== 'draft' && brandName && brandName !== 'NÃO IDENTIFICADO') {
        const manId = await saveManufacturer(
          {
            id: '',
            name: brandName,
            country: result.identification.originCountry.value || '',
            website: '',
            notes: 'Cadastrado automaticamente via módulo Identificar Bateria com IA.',
            active: true,
          },
          true
        );
        matchedManufacturer = {
          id: manId,
          name: brandName,
          country: result.identification.originCountry.value || '',
          website: '',
          notes: '',
          active: true,
        };
      }

      const orderedPhotos = [
        ...photos.filter((p) => p.isPrimary),
        ...photos.filter((p) => !p.isPrimary),
      ];
      const primaryPhoto = orderedPhotos[0];
      const thumbnailUrl = primaryPhoto ? await createCompactThumbnail(primaryPhoto.dataUrl) : '';

      const isPublished = mode === 'publish';
      const unconfirmedList: string[] = [];
      Object.values(result.identification).forEach((val) => {
        if (val && typeof val === 'object' && 'confidence' in val) {
          if (val.confidence === 'A CONFIRMAR' || val.confidence === 'NÃO IDENTIFICADO') {
            unconfirmedList.push(val.value);
          }
        }
      });
      result.drumConfigurations.forEach((d) => {
        if (d.requiresMeasurementConfirmation) {
          unconfirmedList.push(`Medidas de ${d.pieceType} (${d.diameter} x ${d.depth})`);
        }
      });

      const productId = await saveProductWithInternal({
        isNew: !linkedProductId,
        product: {
          id: linkedProductId || '',
          sku: registration.sku.trim() || generateProductSKU(settings.skuPrefix, category.slug),
          categoryId: category.id,
          categoryName: category.name,
          subcategory: result.instrumentKind === 'Eletrônica' ? 'Linha Profissional' : 'Shellpack',
          manufacturerId: matchedManufacturer?.id || '',
          manufacturerName: matchedManufacturer?.name || brandName,
          brand: brandName,
          model: modelName,
          series: result.identification.series.value || '',
          year: result.identification.probableYear.value || '',
          originCountry: result.identification.originCountry.value || '',
          color: result.identification.originalColor.value || '',
          finish: result.identification.commercialFinishName.value || '',
          material: result.shellConstruction.woodOrMaterial.value || '',
          condition: registration.condition,
          conservationState: result.conditionAssessment.classification,
          commercialDescription: result.commercialContent.shortDescription || result.commercialContent.commercialTitle,
          technicalDescription: `${result.commercialContent.fullTechnicalDescription}\n\n${result.identification.historicalContext}`.trim(),
          highlights: (result.commercialContent.highlights || []).slice(0, 20).map((h) => h.slice(0, 280)),
          includedItems: result.hardwareAndComponents.observedInPhotos.join(', '),
          excludedItems: result.originalityAssessment.missingParts.join(', '),
          publicNotes: result.originalityAssessment.authenticityDisclaimer,
          salePrice: registration.salePrice,
          promoPrice: 0,
          promoStart: '',
          promoEnd: '',
          stockQty: registration.stockQty,
          status: isPublished ? 'Disponível' : 'Aguardando cadastro',
          showroomRoom: registration.showroomRoom,
          dynamicSpecs: buildDynamicSpecsFromResult(result, category),
          imageIds: orderedPhotos.map((p) => p.mediaId),
          thumbnailUrl,
          featured: false,
          isNewArrival: true,
          isVintage: registration.isVintage,
          isProInstrument: registration.isProInstrument,
          isPublished,
          aiGeneratedContent: {
            approvedAt: new Date().toLocaleDateString('pt-BR'),
            instagramCaption: result.commercialContent.instagramCaption,
            mercadoLivreDescription: result.commercialContent.mercadoLivreAd,
            olxDescription: result.commercialContent.olxAd,
            facebookMarketplaceDescription: result.commercialContent.facebookMarketplaceAd,
            seoKeywords: [],
            optimizedTitles: [result.commercialContent.commercialTitle],
            sources: consultedSources.map((s) => ({ title: s.title, uri: s.uri })),
            unconfirmedFields: unconfirmedList.slice(0, 20),
          },
        },
        internal: {
          supplier: '',
          acquisitionDate: new Date().toLocaleDateString('pt-BR'),
          acquisitionValue: registration.acquisitionValue,
          transportCost: 0,
          maintenanceCost: 0,
          additionalCosts: 0,
          totalCost: registration.acquisitionValue,
          marginPercent:
            registration.acquisitionValue > 0 && registration.salePrice > 0
              ? Number(
                  (((registration.salePrice - registration.acquisitionValue) / registration.acquisitionValue) * 100).toFixed(1)
                )
              : 0,
          suggestedPrice: registration.salePrice,
          showroomRoom: registration.showroomRoom,
          showroomSector: '',
          showroomPosition: '',
          internalNotes: `Originalidade visual: ${result.originalityAssessment.classification}. ${result.originalityAssessment.visualJustification}`,
        },
      });

      setLinkedProductId(productId);

      const invStatus: AIInvestigation['status'] =
        mode === 'publish' ? 'publicado' : mode === 'approve' ? 'aprovado' : 'rascunho';

      const invId = await persistInvestigationSnapshot(
        invStatus,
        result,
        consultedSources,
        [
          ...researchHistory,
          {
            timestamp: new Date().toLocaleString('pt-BR'),
            action:
              mode === 'publish'
                ? 'Publicado no catálogo'
                : mode === 'approve'
                  ? 'Cadastro aprovado (oculto)'
                  : 'Salvo como rascunho',
            summary: `${brandName} ${modelName} · Produto ${productId}`,
          },
        ].slice(-30),
        productId
      );

      if (mode === 'approve' || mode === 'publish') {
        await saveAIReferenceCorrection({
          detectedSummary: researchHistory[0]?.summary || `${brandName} ${modelName}`,
          approvedBrand: brandName,
          approvedModel: modelName,
          approvedSeries: result.identification.series.value || '',
          approvedYear: result.identification.probableYear.value || '',
          correctionNotes: [
            knownMeasurements && `Medidas confirmadas: ${knownMeasurements}`,
            result.identification.differentiatingFeatures,
          ]
            .filter(Boolean)
            .join(' | ')
            .slice(0, 2000),
          investigationId: invId,
        });
      }

      setStatusBanner({
        type: 'ok',
        text:
          mode === 'publish'
            ? `Instrumento ${brandName} ${modelName} publicado com sucesso no catálogo público da JM Drums ABC.`
            : mode === 'approve'
              ? `Cadastro aprovado e salvo no estoque administrativo (ainda oculto do catálogo público até você publicar).`
              : `Rascunho salvo com segurança em Produtos & Estoque e nas Investigações IA.`,
      });
      onProductSaved?.(productId, isPublished);
    } catch (err) {
      setStatusBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao gravar instrumento no catálogo.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadSavedInvestigation = async (inv: AIInvestigation) => {
    setSavedDrawerOpen(false);
    setBusyAction('load');
    setStatusBanner(null);
    try {
      const loadedPhotos: UploadedEvidencePhoto[] = [];
      for (const id of inv.imageIds || []) {
        const asset = await getMediaAsset(id);
        if (asset) {
          const meta = inv.imageTags?.find((t) => t.mediaId === id);
          loadedPhotos.push({
            mediaId: asset.id,
            filename: asset.filename,
            dataUrl: asset.processedDataUrl,
            originalDataUrl: asset.originalDataUrl,
            angleTag: meta?.angleTag || 'Vista frontal completa',
            note: meta?.note || '',
            isPrimary: meta?.isPrimary ?? inv.primaryImageId === id,
          });
        }
      }
      if (loadedPhotos.length > 0 && !loadedPhotos.some((p) => p.isPrimary)) {
        loadedPhotos[0].isPrimary = true;
      }

      setActiveInvestigationId(inv.id);
      setInvestigationTitle(inv.title);
      setLinkedProductId(inv.linkedProductId || '');
      setPhotos(loadedPhotos);
      setKnownBrand(inv.adminCorrections?.knownBrand || '');
      setKnownModel(inv.adminCorrections?.knownModel || '');
      setKnownMeasurements(inv.adminCorrections?.knownMeasurements || '');
      setFollowUpAnswer(inv.adminCorrections?.followUpAnswer || '');
      setAdminNotes(inv.adminNotes || '');
      setConsultedSources(inv.consultedSources || []);
      setSearchEnabled((inv.consultedSources || []).length > 0);
      setResearchHistory(inv.researchHistory || []);
      setResult(inv.analysisResult && Object.keys(inv.analysisResult).length > 0 ? inv.analysisResult : null);
    } finally {
      setBusyAction(null);
    }
  };

  const resetNewInvestigation = () => {
    setActiveInvestigationId(null);
    setInvestigationTitle('Nova investigação de bateria');
    setLinkedProductId('');
    setPhotos([]);
    setKnownBrand('');
    setKnownModel('');
    setKnownMeasurements('');
    setAdminNotes('');
    setFollowUpAnswer('');
    setResult(null);
    setConsultedSources([]);
    setSearchEnabled(false);
    setResearchHistory([]);
    setStatusBanner(null);
    setRegistration({
      sku: generateProductSKU(settings.skuPrefix, 'bat'),
      categoryId: categories[0]?.id || '',
      condition: 'Seminova',
      salePrice: 0,
      acquisitionValue: 0,
      stockQty: 1,
      showroomRoom: settings.showroomRooms?.[0] || SHOWROOM_ROOMS[0],
      isVintage: false,
      isProInstrument: false,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C] font-semibold">
            Especialista Visual &amp; Catalogação Histórica
          </div>
          <h2 className="font-display text-2xl font-bold text-[#F2F3F5]">
            Identificar Bateria com IA
          </h2>
          <p className="text-sm text-[#8D95A5]">
            Envie múltiplos ângulos, identifique série, período, cascos e ferragens com busca documental real e revise antes de publicar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRefsDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#14161A] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#C9A45C]" />
            Correções registradas ({refCorrections.length})
          </button>

          <button
            type="button"
            onClick={() => setSavedDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#14161A] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#C9A45C]" />
            Investigações salvas ({investigations.length})
          </button>

          <button
            type="button"
            onClick={resetNewInvestigation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova investigação
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            statusBanner.type === 'ok'
              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="text-current opacity-75 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload & Multi-Angle Evidence Workspace */}
      <section
        ref={uploadSectionRef}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFilesInput(e.dataTransfer.files);
        }}
        className={`bg-[#14161A] border rounded-xl p-5 space-y-5 transition-colors ${
          dragOver ? 'border-[#C9A45C] bg-[#181510]' : 'border-white/10'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
              1. Fotografias do Instrumento ({photos.length} enviada{photos.length === 1 ? '' : 's'})
            </h3>
            <p className="text-xs text-[#8D95A5]">
              Todas as imagens são analisadas em conjunto como evidências de um mesmo instrumento. Identifique o ângulo de cada foto quando possível.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer">
              <Camera className="w-4 h-4 text-[#C9A45C]" />
              Fotografar (Câmera)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={uploadingPhotos}
                onChange={(e) => {
                  void handleFilesInput(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {uploadingPhotos ? 'Processando...' : 'Selecionar da galeria'}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploadingPhotos}
                onChange={(e) => {
                  void handleFilesInput(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {photos.length === 0 ? (
          <div className="border border-dashed border-white/15 rounded-xl p-8 text-center space-y-4">
            <UploadCloud className="w-8 h-8 text-[#C9A45C] mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F2F3F5]">
                Arraste fotografias do computador ou capture pelo celular
              </p>
              <p className="text-xs text-[#8D95A5]">
                Dica: inclua vista frontal completa, plaqueta (badge), canoas, tom holders, pés do bumbo e interior do casco para máxima precisão.
              </p>
            </div>
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] text-[#8D95A5]">Teste rápido com fotos de demonstração:</span>
              <button
                type="button"
                disabled={uploadingPhotos}
                onClick={() => void handleLoadShowroomSample('tama')}
                className="px-2.5 py-1 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded text-[11px] text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
              >
                Testar c/ fotos de kit + badge (2 fotos)
              </button>
              <button
                type="button"
                disabled={uploadingPhotos}
                onClick={() => void handleLoadShowroomSample('michael')}
                className="px-2.5 py-1 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded text-[11px] text-[#C4C9D4] hover:text-[#F2F3F5] cursor-pointer"
              >
                Testar c/ foto frontal completa (1 foto)
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {photos.map((photo, idx) => (
              <div
                key={photo.mediaId}
                className={`bg-[#0B0C0E] border rounded-xl overflow-hidden flex flex-col ${
                  photo.isPrimary ? 'border-[#C9A45C]' : 'border-white/10'
                }`}
              >
                <div className="aspect-[4/3] bg-[#14161A] relative">
                  <img
                    src={photo.dataUrl}
                    alt={photo.filename}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 bg-black/75 px-2 py-0.5 rounded text-[11px] font-medium text-[#F2F3F5]">
                    {photo.isPrimary ? 'Foto Principal' : `Evidência ${idx + 1}`}
                  </div>
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoomSrc(photo.dataUrl)}
                      title="Ampliar para inspecionar detalhes"
                      className="p-1.5 bg-black/75 rounded text-[#F2F3F5] hover:text-[#C9A45C] cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPhoto(photo);
                        setBrightness(100);
                        setContrast(100);
                        setSaturate(100);
                        setCropZoom(1);
                      }}
                      title="Ajustar luz / contraste / recorte (não destrutivo)"
                      className="p-1.5 bg-black/75 rounded text-[#F2F3F5] hover:text-[#C9A45C] cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 space-y-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-[#8D95A5] mb-1">
                      Conteúdo / Ângulo (opcional)
                    </label>
                    <select
                      value={photo.angleTag}
                      onChange={(e) =>
                        setPhotos((prev) =>
                          prev.map((p) =>
                            p.mediaId === photo.mediaId ? { ...p, angleTag: e.target.value } : p
                          )
                        )
                      }
                      className="w-full px-2 py-1.5 bg-[#14161A] border border-white/15 rounded text-[11px] text-[#F2F3F5]"
                    >
                      {IMAGE_ANGLE_TAGS.map((tag) => (
                        <option key={tag} value={tag}>
                          {tag}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={photo.note}
                    onChange={(e) =>
                      setPhotos((prev) =>
                        prev.map((p) =>
                          p.mediaId === photo.mediaId ? { ...p, note: e.target.value } : p
                        )
                      )
                    }
                    placeholder="Nota rápida sobre esta foto..."
                    className="w-full px-2 py-1 bg-[#14161A] border border-white/10 rounded text-[11px] text-[#C4C9D4]"
                  />

                  <div className="flex items-center justify-between pt-1 border-t border-white/10">
                    <button
                      type="button"
                      disabled={photo.isPrimary}
                      onClick={() =>
                        setPhotos((prev) =>
                          prev.map((p) => ({ ...p, isPrimary: p.mediaId === photo.mediaId }))
                        )
                      }
                      className={`inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer ${
                        photo.isPrimary ? 'text-[#C9A45C]' : 'text-[#8D95A5] hover:text-[#F2F3F5]'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      {photo.isPrimary ? 'Principal' : 'Definir principal'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => {
                          const filtered = prev.filter((p) => p.mediaId !== photo.mediaId);
                          if (filtered.length > 0 && !filtered.some((p) => p.isPrimary)) {
                            filtered[0] = { ...filtered[0], isPrimary: true };
                          }
                          return filtered;
                        })
                      }
                      title="Remover foto"
                      className="p-1 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Admin Notes & Pre-analysis Hints */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
          <div>
            <label className="block text-[11px] text-[#8D95A5] mb-1">
              Marca / Modelo suspeito (opcional)
            </label>
            <input
              type="text"
              value={knownBrand || knownModel ? `${knownBrand} ${knownModel}`.trim() : ''}
              onChange={(e) => {
                setKnownBrand(e.target.value);
                setKnownModel('');
              }}
              placeholder="Deixe vazio se quiser descoberta 100% visual"
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#8D95A5] mb-1">
              Medidas físicas medidas com trena (opcional)
            </label>
            <input
              type="text"
              value={knownMeasurements}
              onChange={(e) => setKnownMeasurements(e.target.value)}
              placeholder='Ex: Bumbo 22x18", Tons 10x8" e 12x9", Surdo 16x16"'
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#8D95A5] mb-1">
              Observações do showroom / etiquetas ilegíveis
            </label>
            <input
              type="text"
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Ex: Número de série gravado na plaqueta: ..., pele foi trocada..."
              className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 rounded-lg text-[#F2F3F5]"
            />
          </div>
        </div>

        {/* Analyze Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-[11px] text-[#8D95A5]">
            A IA cruza plaquetas, canoas, aros, suspensão, pés, revestimento e realiza pesquisa externa antes de sugerir qualquer cadastro.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {result && (
              <button
                type="button"
                disabled={!!busyAction || photos.length === 0}
                onClick={() => void runIdentification(true, followUpAnswer)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1F24] border border-white/15 hover:border-[#C9A45C] rounded-lg text-xs font-semibold text-[#F2F3F5] cursor-pointer disabled:opacity-50"
              >
                <Search className="w-4 h-4 text-[#C9A45C]" />
                Aprofundar pesquisa
              </button>
            )}

            <button
              type="button"
              disabled={!!busyAction || photos.length === 0}
              onClick={() => void runIdentification(false, followUpAnswer)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] hover:bg-[#D8B672] text-[#0B0C0E] rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'analyze' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {busyAction === 'analyze'
                ? 'Investigando imagens e fontes...'
                : result
                  ? 'Reanalisar com novas evidências'
                  : 'Analisar imagens'}
            </button>
          </div>
        </div>
      </section>

      {/* Structured Identification Review & Approval Workspace */}
      {result && (
        <DrumIdentifierResultsView
          result={result}
          onChangeResult={setResult}
          consultedSources={consultedSources}
          searchEnabled={searchEnabled}
          photos={photos}
          settings={settings}
          categories={categories}
          registration={registration}
          onChangeRegistration={setRegistration}
          followUpAnswer={followUpAnswer}
          onChangeFollowUpAnswer={setFollowUpAnswer}
          onDeepenResearch={() => void runIdentification(true, followUpAnswer)}
          onRunFollowUpWithEvidence={() => void runIdentification(false, followUpAnswer)}
          onFocusUploadForEvidence={() =>
            uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          onSaveDraft={() => handleSaveToCatalog('draft')}
          onApproveRegistration={() => handleSaveToCatalog('approve')}
          onPublishCatalog={() => handleSaveToCatalog('publish')}
          busyAction={busyAction}
        />
      )}

      {/* Research History Timeline */}
      {researchHistory.length > 0 && (
        <section className="bg-[#14161A] border border-white/10 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C9A45C]">
            <Clock className="w-4 h-4" />
            Histórico desta investigação
          </div>
          <div className="divide-y divide-white/10 text-xs">
            {researchHistory.map((h, i) => (
              <div key={i} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#F2F3F5]">{h.action}</span>
                  <span className="text-[#8D95A5]"> — {h.summary}</span>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#8D95A5]">{h.timestamp}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Investigations Modal Drawer */}
      {savedDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                  Investigações Salvas ({investigations.length})
                </h3>
                <p className="text-xs text-[#8D95A5]">
                  Retome investigações em andamento, rascunhos ou cadastros aprovados anteriormente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSavedDrawerOpen(false)}
                className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
              {investigations.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#8D95A5]">
                  Nenhuma investigação registrada ainda.
                </div>
              ) : (
                investigations.map((inv) => (
                  <div
                    key={inv.id}
                    className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#F2F3F5]">{inv.title}</div>
                      <div className="text-[11px] text-[#8D95A5]">
                        Status: <span className="text-[#C9A45C]">{inv.status}</span> · {inv.imageIds?.length || 0} foto(s) ·{' '}
                        {formatDateBR(inv.updatedAt || inv.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleLoadSavedInvestigation(inv)}
                        className="px-3 py-1.5 bg-[#C9A45C] text-[#0B0C0E] font-semibold rounded cursor-pointer"
                      >
                        Abrir investigação
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteAIInvestigation(inv.id)}
                        title="Excluir registro"
                        className="p-1.5 text-[#8D95A5] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Reference Corrections Log Modal */}
      {refsDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                  Referências e Correções Aprovadas pelo Administrador
                </h3>
                <p className="text-xs text-[#8D95A5]">
                  Base de apoio interna da JM Drums ABC consultada em análises futuras para manter consistência histórica (sem alterar os pesos do modelo).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefsDrawerOpen(false)}
                className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-2.5 text-xs">
              {refCorrections.length === 0 ? (
                <div className="text-center py-8 text-[#8D95A5]">
                  Ao aprovar ou publicar uma bateria identificada, a confirmação fica registrada aqui automaticamente.
                </div>
              ) : (
                refCorrections.map((rc) => (
                  <div key={rc.id} className="bg-[#0B0C0E] border border-white/10 rounded-lg p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F2F3F5]">
                        {rc.approvedBrand} {rc.approvedModel} {rc.approvedSeries ? `(${rc.approvedSeries})` : ''}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#C9A45C]">
                        {rc.approvedYear || 'Ano N/I'}
                      </span>
                    </div>
                    {rc.correctionNotes && <p className="text-[11px] text-[#C4C9D4]">{rc.correctionNotes}</p>}
                    <div className="text-[10px] text-[#8D95A5]">
                      Aprovado por {rc.approvedBy} · {formatDateBR(rc.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Non-Destructive Quick Image Adjustment Modal */}
      {editingPhoto && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#14161A] border border-white/10 rounded-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F2F3F5]">
                  Ajuste Não Destrutivo da Fotografia
                </h3>
                <p className="text-xs text-[#8D95A5]">
                  Ajuste iluminação, contraste e recorte sem alterar as características reais do instrumento. O original é preservado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhoto(null)}
                className="p-2 text-[#A3AAB8] hover:text-[#F2F3F5] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 overflow-y-auto">
              <div className="md:col-span-7 bg-[#0B0C0E] border border-white/10 rounded-xl p-3 flex items-center justify-center">
                <canvas ref={editCanvasRef} className="max-w-full max-h-[360px] object-contain rounded" />
              </div>
              <div className="md:col-span-5 space-y-4 text-xs">
                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Brilho</span>
                    <span className="font-mono-tabular">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={145}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Contraste</span>
                    <span className="font-mono-tabular">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={150}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Saturação</span>
                    <span className="font-mono-tabular">{saturate}%</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={140}
                    value={saturate}
                    onChange={(e) => setSaturate(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1 text-[#C4C9D4]">
                    <span>Zoom de enquadramento</span>
                    <span className="font-mono-tabular">{cropZoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={cropZoom}
                    onChange={(e) => setCropZoom(Number(e.target.value))}
                    className="w-full accent-[#C9A45C]"
                  />
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={savingPhotoEdit}
                    onClick={() => void handleSavePhotoAdjustment()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#C9A45C] text-[#0B0C0E] font-bold rounded-lg cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {savingPhotoEdit ? 'Salvando...' : 'Aplicar ajuste na cópia'}
                  </button>
                  <button
                    type="button"
                    disabled={savingPhotoEdit}
                    onClick={() => void handleRestoreOriginalPhoto(editingPhoto)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 bg-[#1C1F24] border border-white/15 text-[#C4C9D4] rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar original intacto
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Zoom Lightbox */}
      {zoomSrc && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomSrc(null)}
        >
          <img
            src={zoomSrc}
            alt="Ampliação de detalhe"
            className="max-w-full max-h-[92vh] object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
};
