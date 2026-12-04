import type {
  Category,
  DynamicSpecs,
  ProductCondition,
  ProductStatus,
  SpecTemplateType,
  StoreSettings,
} from '../types/catalog';

export const BOOTSTRAP_ADMIN_EMAIL = 'jairjudy@gmail.com';

export const HERO_WORKSHOP_IMG = '/src/assets/images/hero_drum_workshop_1796412161760.jpg';
export const SHOWROOM_ROOM_IMG = '/src/assets/images/showroom_acoustic_room_1796412162160.jpg';
export const VINTAGE_BRASS_IMG = '/src/assets/images/vintage_brass_detail_1796412162223.jpg';
export const CYMBAL_BRONZE_IMG = '/src/assets/images/cymbal_bronze_texture_1796412162453.jpg';

export const PRODUCT_CONDITIONS: ProductCondition[] = [
  'Nova',
  'Seminova',
  'Usada',
  'Vintage',
  'Restaurada',
];

export const PRODUCT_STATUSES: ProductStatus[] = [
  'Disponível',
  'Reservado',
  'Vendido',
  'Em manutenção',
  'Em restauração',
  'Sob encomenda',
  'Aguardando cadastro',
  'Indisponível',
];

export const SHOWROOM_ROOMS: string[] = [
  'Sala 1 — Kits Acústicos Principais',
  'Sala 2 — Vintage & Raridades',
  'Sala 3 — Caixas & Percussão Fina',
  'Sala 4 — Pratos & Ligas B20',
  'Sala 5 — Baterias Eletrônicas',
  'Sala 6 — Ferragens, Cases & Luthieria',
];

export const INITIAL_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'baterias-acusticas',
    name: 'Baterias acústicas',
    slug: 'baterias-acusticas',
    description: 'Kits completos e shellpacks acústicos profissionais e intermediários.',
    order: 1,
    active: true,
    subcategories: ['Shellpack', 'Kit Completo', 'Compacta / Jazz', 'Custom Shop'],
    specTemplate: 'acoustic_drums',
  },
  {
    id: 'baterias-eletronicas',
    name: 'Baterias eletrônicas',
    slug: 'baterias-eletronicas',
    description: 'Kits eletrônicos com peles mesh, módulos digitais e triggers.',
    order: 2,
    active: true,
    subcategories: ['Linha Estudo', 'Linha Profissional', 'Módulos Avulsos', 'Pads e Triggers'],
    specTemplate: 'electronic_drums',
  },
  {
    id: 'vintage-raridades',
    name: 'Vintage & Raridades',
    slug: 'vintage-raridades',
    description: 'Instrumentos históricos, edições limitadas e peças de coleção.',
    order: 3,
    active: true,
    subcategories: ['Kits Vintage', 'Caixas Vintage', 'Pratos Antigos', 'Edições Limitadas'],
    specTemplate: 'acoustic_drums',
  },
  {
    id: 'caixas',
    name: 'Caixas',
    slug: 'caixas',
    description: 'Caixas em madeira, metal e materiais híbridos de diversas medidas.',
    order: 4,
    active: true,
    subcategories: ['Madeira', 'Aço / Steel', 'Brass / Bronze', 'Alumínio', 'Piccolo'],
    specTemplate: 'snare',
  },
  {
    id: 'pratos',
    name: 'Pratos',
    slug: 'pratos',
    description: 'Pratos individuais e sets em B20, B12, B8 e bronze martelado.',
    order: 5,
    active: true,
    subcategories: ['Ride', 'Crash', 'Hi-Hat / Chimbal', 'Splash', 'China', 'Sets / Kits'],
    specTemplate: 'cymbal',
  },
  {
    id: 'ferragens',
    name: 'Ferragens',
    slug: 'ferragens',
    description: 'Pedais, estantes, racks, máquinas de chimbal e bancos profissionais.',
    order: 6,
    active: true,
    subcategories: ['Pedal Simples', 'Pedal Duplo', 'Estante de Prato', 'Estante de Caixa', 'Máquina de Chimbal', 'Banco', 'Rack'],
    specTemplate: 'hardware',
  },
  {
    id: 'peles',
    name: 'Peles',
    slug: 'peles',
    description: 'Peles batedeiras, respostas, hidráulicas, porosas e filme duplo.',
    order: 7,
    active: true,
    subcategories: ['Porosa (Coated)', 'Transparente (Clear)', 'Filme Duplo', 'Resposta', 'Bumbo'],
    specTemplate: 'generic',
  },
  {
    id: 'baquetas',
    name: 'Baquetas',
    slug: 'baquetas',
    description: 'Baquetas em Hickory, Maple, vassourinhas, rods e mallets.',
    order: 8,
    active: true,
    subcategories: ['Hickory', 'Maple', 'Ponta de Nylon', 'Vassourinhas / Rods', 'Mallets'],
    specTemplate: 'generic',
  },
  {
    id: 'cases-e-bags',
    name: 'Cases e Bags',
    slug: 'cases-e-bags',
    description: 'Hard cases, soft bags acolchoados para kits, caixas, pratos e ferragens.',
    order: 9,
    active: true,
    subcategories: ['Hard Case', 'Bag para Kit', 'Bag para Caixa', 'Bag para Pratos', 'Bag para Ferragens'],
    specTemplate: 'generic',
  },
  {
    id: 'pecas-de-reposicao',
    name: 'Peças de reposição',
    slug: 'pecas-de-reposicao',
    description: 'Aros, canoas, parafusos de afinação, automáticos, esteiras e clamps.',
    order: 10,
    active: true,
    subcategories: ['Aros', 'Canoas', 'Automáticos', 'Esteiras', 'Parafusos e Garras'],
    specTemplate: 'generic',
  },
  {
    id: 'acessorios',
    name: 'Acessórios',
    slug: 'acessorios',
    description: 'Abafadores, chaves de afinação, tapetes, pads de estudo e metrônomos.',
    order: 11,
    active: true,
    subcategories: ['Pads de Estudo', 'Abafadores', 'Chaves de Afinação', 'Microfones / Acessórios'],
    specTemplate: 'generic',
  },
  {
    id: 'percussao-complementar',
    name: 'Percussão complementar',
    slug: 'percussao-complementar',
    description: 'Cowbells, blocos sonoros, pandeiros, cajóns, chimes e efeitos.',
    order: 12,
    active: true,
    subcategories: ['Cowbell', 'Jam Block', 'Pandeiro / Meia-lua', 'Cajón', 'Chimes e Efeitos'],
    specTemplate: 'generic',
  },
  {
    id: 'servicos-de-luthieria',
    name: 'Serviços de luthieria',
    slug: 'servicos-de-luthieria',
    description: 'Restauração, bordas (bearing edge), polimento, troca de revestimento e regulagem.',
    order: 13,
    active: true,
    subcategories: ['Restauração Completa', 'Revisão e Regulagem', 'Recorte de Bordas', 'Polimento e Cromagem'],
    specTemplate: 'generic',
  },
];

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'JM Drums ABC',
  slogan: 'Aqui, literalmente, você encontra as melhores oportunidades.',
  logoDataUrl: '',
  whatsappNumber: '5511999999999',
  instagramHandle: '@jmdrumsabc',
  email: 'contato@jmdrumsabc.com.br',
  address: 'Região do Grande ABC — Atendimento com hora marcada no Showroom',
  cityState: 'Santo André / São Bernardo / São Caetano — SP',
  businessHours: 'Segunda a Sábado — Agendamento prévio via WhatsApp',
  showroomIntro:
    'Nosso showroom reúne seis salas especializadas para que bateristas, colecionadores e estúdios avaliem cada instrumento com calma, acústica dedicada e curadoria técnica.',
  showroomRooms: SHOWROOM_ROOMS,
  skuPrefix: 'JM',
};

export function createEmptyDynamicSpecs(template: SpecTemplateType): DynamicSpecs {
  return {
    template,
    acoustic: {
      drumCount: '',
      drums: [],
      woodType: '',
      pliesCount: '',
      shellThickness: '',
      reinforcementRings: '',
      finishType: '',
      lugType: '',
      hoopType: '',
      tuningLugsPerSide: '',
      suspensionSystem: '',
      installedHeads: '',
      kitConfiguration: '',
      includedHardware: '',
      includedCymbals: '',
    },
    snare: {
      diameter: '',
      depth: '',
      shellMaterial: '',
      thickness: '',
      tuningLugs: '',
      hoopType: '',
      throwOff: '',
      snareWires: '',
      heads: '',
      finish: '',
    },
    cymbal: {
      diameter: '',
      alloy: '',
      weight: '',
      thickness: '',
      series: '',
      finish: '',
      cymbalType: '',
      soundCharacteristics: '',
      conservationState: '',
    },
    edrum: {
      moduleModel: '',
      kitsCount: '',
      soundsCount: '',
      padsConfig: '',
      headType: '',
      sensitivityZones: '',
      connections: '',
      hasUsb: false,
      hasMidi: false,
      hasBluetooth: false,
      includedAccessories: '',
    },
    hardware: {
      material: '',
      weight: '',
      minHeight: '',
      maxHeight: '',
      compatibleDiameters: '',
      stagesCount: '',
      feetType: '',
      adjustmentSystem: '',
    },
    customFields: [],
  };
}

export function formatBRL(value: number | undefined | null): string {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateBR(input: unknown): string {
  if (!input) return '—';
  let date: Date | null = null;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'object' && input !== null && 'toDate' in input && typeof (input as { toDate: () => Date }).toDate === 'function') {
    date = (input as { toDate: () => Date }).toDate();
  } else if (typeof input === 'string') {
    // Handle DD/MM/AAAA directly
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(input.trim())) {
      return input.trim();
    }
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (typeof input === 'number') {
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function getDaysInStock(acquisitionDate: string | undefined, createdAt: unknown): number {
  let start: Date | null = null;
  if (acquisitionDate && /^\d{2}\/\d{2}\/\d{4}$/.test(acquisitionDate.trim())) {
    const [d, m, y] = acquisitionDate.trim().split('/').map(Number);
    start = new Date(y, m - 1, d);
  } else if (acquisitionDate && /^\d{4}-\d{2}-\d{2}$/.test(acquisitionDate.trim())) {
    start = new Date(acquisitionDate.trim());
  } else if (createdAt && typeof createdAt === 'object' && 'toDate' in createdAt && typeof (createdAt as { toDate: () => Date }).toDate === 'function') {
    start = (createdAt as { toDate: () => Date }).toDate();
  }
  if (!start || Number.isNaN(start.getTime())) return 0;
  const diff = Date.now() - start.getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function isPromoActive(promoPrice?: number, promoStart?: string, promoEnd?: string): boolean {
  if (!promoPrice || promoPrice <= 0) return false;
  const now = new Date();
  const parseBR = (s?: string): Date | null => {
    if (!s) return null;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s.trim())) {
      const [d, m, y] = s.trim().split('/').map(Number);
      return new Date(y, m - 1, d, 23, 59, 59);
    }
    const parsed = new Date(s);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };
  const start = parseBR(promoStart);
  const end = parseBR(promoEnd);
  if (start) {
    start.setHours(0, 0, 0, 0);
    if (now < start) return false;
  }
  if (end) {
    end.setHours(23, 59, 59, 999);
    if (now > end) return false;
  }
  return true;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = (phone || '5511999999999').replace(/\D/g, '');
  const normalized = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function generateProductSKU(prefix: string, categorySlug: string): string {
  const cleanPrefix = (prefix || 'JM').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'JM';
  const catCode = (categorySlug || 'INS').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'INS';
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `${cleanPrefix}-${catCode}-${rand}`;
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'categoria';
}
