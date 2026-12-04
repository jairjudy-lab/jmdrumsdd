export type ProductCondition = 'Nova' | 'Seminova' | 'Usada' | 'Vintage' | 'Restaurada';

export type ProductStatus =
  | 'Disponível'
  | 'Reservado'
  | 'Vendido'
  | 'Em manutenção'
  | 'Em restauração'
  | 'Sob encomenda'
  | 'Aguardando cadastro'
  | 'Indisponível';

export type SpecTemplateType =
  | 'acoustic_drums'
  | 'snare'
  | 'cymbal'
  | 'electronic_drums'
  | 'hardware'
  | 'generic';

export interface DrumShellItem {
  id: string;
  pieceType: string; // Bumbo, Tom 1, Tom 2, Surdo, Caixa, etc.
  diameterInches: string;
  depthInches: string;
  notes?: string;
}

export interface AcousticDrumSpecs {
  drumCount: string;
  drums: DrumShellItem[];
  woodType: string;
  pliesCount: string;
  shellThickness: string;
  reinforcementRings: string;
  finishType: string;
  lugType: string;
  hoopType: string;
  tuningLugsPerSide: string;
  suspensionSystem: string;
  installedHeads: string;
  kitConfiguration: 'Shellpack' | 'Kit completo' | 'A confirmar' | '';
  includedHardware: string;
  includedCymbals: string;
}

export interface SnareSpecs {
  diameter: string;
  depth: string;
  shellMaterial: string;
  thickness: string;
  tuningLugs: string;
  hoopType: string;
  throwOff: string;
  snareWires: string;
  heads: string;
  finish: string;
}

export interface CymbalSpecs {
  diameter: string;
  alloy: string;
  weight: string;
  thickness: string;
  series: string;
  finish: string;
  cymbalType: string;
  soundCharacteristics: string;
  conservationState: string;
}

export interface EDrumSpecs {
  moduleModel: string;
  kitsCount: string;
  soundsCount: string;
  padsConfig: string;
  headType: string;
  sensitivityZones: string;
  connections: string;
  hasUsb: boolean;
  hasMidi: boolean;
  hasBluetooth: boolean;
  includedAccessories: string;
}

export interface HardwareSpecs {
  material: string;
  weight: string;
  minHeight: string;
  maxHeight: string;
  compatibleDiameters: string;
  stagesCount: string;
  feetType: string;
  adjustmentSystem: string;
}

export interface CustomSpecField {
  id: string;
  label: string;
  value: string;
}

export interface DynamicSpecs {
  template: SpecTemplateType;
  acoustic?: AcousticDrumSpecs;
  snare?: SnareSpecs;
  cymbal?: CymbalSpecs;
  edrum?: EDrumSpecs;
  hardware?: HardwareSpecs;
  customFields: CustomSpecField[];
}

export interface AIGeneratedContent {
  approvedAt?: string;
  instagramCaption?: string;
  mercadoLivreDescription?: string;
  olxDescription?: string;
  facebookMarketplaceDescription?: string;
  seoKeywords?: string[];
  optimizedTitles?: string[];
  sources?: Array<{ title: string; uri: string }>;
  unconfirmedFields?: string[];
}

export interface PublicProduct {
  id: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  subcategory: string;
  manufacturerId: string;
  manufacturerName: string;
  brand: string;
  model: string;
  series: string;
  year: string;
  originCountry: string;
  color: string;
  finish: string;
  material: string;
  condition: ProductCondition;
  conservationState: string;
  commercialDescription: string;
  technicalDescription: string;
  highlights: string[];
  includedItems: string;
  excludedItems: string;
  publicNotes: string;
  salePrice: number;
  promoPrice?: number;
  promoStart?: string;
  promoEnd?: string;
  stockQty: number;
  status: ProductStatus;
  showroomRoom: string;
  dynamicSpecs: DynamicSpecs;
  imageIds: string[];
  thumbnailUrl: string;
  featured: boolean;
  isNewArrival: boolean;
  isVintage: boolean;
  isProInstrument: boolean;
  isPublished: boolean;
  aiGeneratedContent?: AIGeneratedContent;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ProductInternal {
  productId: string;
  supplier: string;
  acquisitionDate: string;
  acquisitionValue: number;
  transportCost: number;
  maintenanceCost: number;
  additionalCosts: number;
  totalCost: number;
  marginPercent: number;
  suggestedPrice: number;
  showroomRoom: string;
  showroomSector: string;
  showroomPosition: string;
  internalNotes: string;
  updatedBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StockHistoryEntry {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  changeType: 'created' | 'status' | 'stock' | 'price' | 'location' | 'archive';
  previousValue: string;
  newValue: string;
  note: string;
  changedBy: string;
  createdAt: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  active: boolean;
  subcategories: string[];
  specTemplate: SpecTemplateType;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Manufacturer {
  id: string;
  name: string;
  country: string;
  website: string;
  notes: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MediaAsset {
  id: string;
  filename: string;
  mimeType: string;
  originalDataUrl: string;
  processedDataUrl: string;
  width?: number;
  height?: number;
  isLogo: boolean;
  uploadedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  slogan: string;
  logoDataUrl: string;
  whatsappNumber: string;
  instagramHandle: string;
  email: string;
  address: string;
  cityState: string;
  businessHours: string;
  showroomIntro: string;
  showroomRooms: string[];
  skuPrefix: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  role: 'admin' | 'super_admin';
  createdAt?: unknown;
}

export interface SmartCatalogAIResult {
  preliminaryIdentification: {
    brand: string;
    model: string;
    series: string;
    year: string;
    originCountry: string;
    color: string;
    finish: string;
    material: string;
    estimatedCondition: string;
    conservationNotes?: string;
  };
  suggestedCategory: string;
  suggestedSubcategory: string;
  technicalSpecs: {
    summary: string;
    woodOrAlloy?: string;
    plies?: string;
    thickness?: string;
    hardwareFinish?: string;
    hoops?: string;
    lugsAndTuning?: string;
    drumDimensions?: string[];
    cymbalType?: string;
    cymbalDiameter?: string;
    cymbalWeight?: string;
    snareDiameter?: string;
    snareDepth?: string;
    edrumModule?: string;
    unconfirmedFields: string[];
  };
  commercialDescription: string;
  technicalDescription: string;
  highlights: string[];
  instagramCaption: string;
  mercadoLivreDescription: string;
  olxDescription: string;
  facebookMarketplaceDescription: string;
  seoKeywords: string[];
  optimizedTitles: string[];
  verificationNotice: string;
}

export interface SmartCatalogAIResponse {
  ok: boolean;
  result?: SmartCatalogAIResult;
  sources?: Array<{ title: string; uri: string }>;
  researchSummary?: string;
  error?: string;
}

// === MÓDULO DE IDENTIFICAÇÃO INTELIGENTE DE BATERIAS POR IMAGEM ===

export type ConfidenceLevel =
  | 'CONFIRMADO'
  | 'ALTA CONFIANÇA'
  | 'PROVÁVEL'
  | 'A CONFIRMAR'
  | 'NÃO IDENTIFICADO';

export type InfoSourceType =
  | 'Observado nas fotografias'
  | 'Encontrado em documentos'
  | 'Inferido pela IA'
  | 'Informado pelo administrador';

export type OriginalityClassification =
  | 'Aparentemente original'
  | 'Predominantemente original'
  | 'Parcialmente original'
  | 'Restaurada'
  | 'Modificada'
  | 'Não foi possível determinar';

export type ConditionClassification =
  | 'Excelente'
  | 'Muito bom'
  | 'Bom'
  | 'Regular'
  | 'Necessita manutenção'
  | 'Necessita restauração';

export const IMAGE_ANGLE_TAGS = [
  'Vista frontal completa',
  'Vista traseira',
  'Vista lateral',
  'Vista superior',
  'Plaqueta de identificação (badge)',
  'Número de série',
  'Canoas de afinação',
  'Aros',
  'Interior dos cascos',
  'Bordas dos cascos (bearing edges)',
  'Sistema de suspensão',
  'Tom holders',
  'Pés do bumbo',
  'Garras e presilhas',
  'Automático da caixa',
  'Revestimento e acabamento',
  'Etiquetas internas',
  'Módulo eletrônico',
] as const;

export type ImageAngleTag = (typeof IMAGE_ANGLE_TAGS)[number];

export interface IdentifiedField {
  value: string;
  confidence: ConfidenceLevel;
  sourceType: InfoSourceType;
  evidence: string;
}

export interface IdentificationHypothesis {
  rank: number;
  brand: string;
  model: string;
  series: string;
  period: string;
  confidence: ConfidenceLevel;
  keyDifferences: string;
  supportingEvidence: string;
}

export interface DrumUnitIdentification {
  pieceType: string;
  diameter: string;
  depth: string;
  tuningLugs: string;
  hoopType: string;
  lugType: string;
  material: string;
  mountingSystem: string;
  headType: string;
  specialNotes: string;
  confidence: ConfidenceLevel;
  requiresMeasurementConfirmation: boolean;
}

export interface VisualReferenceItem {
  title: string;
  referenceType: string;
  yearOrPeriod: string;
  sourceUrl: string;
  comparisonNotes: string;
}

export interface ConsultedSource {
  title: string;
  uri: string;
  year?: string;
  evidenceUsed?: string;
}

export interface DrumIdentificationResult {
  instrumentKind: 'Acústica' | 'Eletrônica' | 'Caixa / Avulso' | 'Vintage / Híbrido';
  identification: {
    manufacturer: IdentifiedField;
    brand: IdentifiedField;
    model: IdentifiedField;
    series: IdentifiedField;
    manufacturerCode: IdentifiedField;
    originCountry: IdentifiedField;
    probableYear: IdentifiedField;
    decade: IdentifiedField;
    productionPeriod: IdentifiedField;
    commercialCategory: IdentifiedField;
    instrumentLevel: IdentifiedField;
    originalColor: IdentifiedField;
    commercialFinishName: IdentifiedField;
    serialNumber: IdentifiedField;
    historicalContext: string;
    differentiatingFeatures: string;
  };
  hypotheses: IdentificationHypothesis[];
  visualEvidences: {
    badgesAndLogos: string;
    serialObservation: string;
    lugsAndTuning: string;
    hoopsAndClaws: string;
    mountsAndSuspension: string;
    spursAndLegs: string;
    finishAndWrap: string;
    shellInteriorAndEdges: string;
    airVentsAndReRings: string;
    bassDrumHeadWarning: string;
  };
  shellConstruction: {
    woodOrMaterial: IdentifiedField;
    woodCombination: IdentifiedField;
    pliesCount: IdentifiedField;
    shellThickness: IdentifiedField;
    reinforcementRings: IdentifiedField;
    bearingEdgeType: IdentifiedField;
    constructionProcess: IdentifiedField;
    interiorFinish: IdentifiedField;
    exteriorFinish: IdentifiedField;
  };
  drumConfigurations: DrumUnitIdentification[];
  hardwareAndComponents: {
    suspensionSystem: string;
    tomHolders: string;
    bassDrumSpurs: string;
    floorTomLegs: string;
    clawsAndRods: string;
    hoopsMaterial: string;
    snareThrowOffAndWires: string;
    clampsPedalsStands: string;
    electronicModuleAndPads: string;
    observedInPhotos: string[];
    originalFactoryConfiguration: string[];
  };
  originalityAssessment: {
    classification: OriginalityClassification;
    originalComponents: string[];
    replacedOrNonOriginalComponents: string[];
    otherBrandHardware: string;
    nonOriginalWrapOrFinish: string;
    extraHolesOrStructuralChanges: string;
    previousRestorationsOrAdaptations: string;
    missingParts: string[];
    visualJustification: string;
    authenticityDisclaimer: string;
  };
  conditionAssessment: {
    classification: ConditionClassification;
    visibleSigns: {
      oxidationAndCorrosion: string;
      scratchesAndChromeWear: string;
      wrapPeelingOrCracks: string;
      dentsAndMissingParts: string;
      headWear: string;
      shellDamageRisk: string;
    };
    physicalInspectionRequired: string[];
  };
  followUpInvestigation: {
    needsMoreInfo: boolean;
    summaryReason: string;
    requestedPhotosAndData: string[];
  };
  visualReferences: {
    searchNotes: string;
    items: VisualReferenceItem[];
  };
  commercialContent: {
    commercialTitle: string;
    shortDescription: string;
    fullTechnicalDescription: string;
    historicalContext: string;
    highlights: string[];
    salesArguments: string[];
    instagramCaption: string;
    mercadoLivreAd: string;
    olxAd: string;
    facebookMarketplaceAd: string;
    catalogSpecSummary: string;
  };
}

export interface InvestigationImageMeta {
  mediaId: string;
  angleTag: string;
  note?: string;
  isPrimary?: boolean;
}

export interface AIInvestigation {
  id: string;
  title: string;
  status: 'em_investigacao' | 'rascunho' | 'aprovado' | 'publicado';
  imageIds: string[];
  imageTags: InvestigationImageMeta[];
  primaryImageId: string;
  adminNotes: string;
  analysisResult?: DrumIdentificationResult;
  consultedSources: ConsultedSource[];
  researchHistory: Array<{
    timestamp: string;
    action: string;
    summary: string;
  }>;
  adminCorrections?: Record<string, string>;
  linkedProductId?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AIReferenceCorrection {
  id: string;
  detectedSummary: string;
  approvedBrand: string;
  approvedModel: string;
  approvedSeries: string;
  approvedYear: string;
  correctionNotes: string;
  investigationId: string;
  approvedBy: string;
  createdAt?: unknown;
}

export interface IdentifyDrumResponse {
  ok: boolean;
  result?: DrumIdentificationResult;
  consultedSources?: ConsultedSource[];
  searchEnabled?: boolean;
  error?: string;
}
