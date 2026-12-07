/**
 * The professional profile vocabulary: titles, departments, seniority,
 * employment type, and the company facts (industry, size, business type).
 *
 * Onboarding used to ask one question, "What do you do?", from seven sales
 * roles. A recruiter, a procurement lead, an engineer evaluating vendors or a
 * partnerships manager had no answer, and the choice they forced was wrong
 * data. This module replaces that question with a job title anyone can type
 * (searchable, any custom title accepted), and works out the rest in code:
 *
 *   · department and seniority from the title's words, editable
 *   · the Home layout ("focus") from department and seniority, editable
 *
 * No model call: a title is a few words and these are keyword rules. A title
 * nothing matches still saves exactly as typed; only the derived fields fall
 * back to "other" and a balanced layout.
 *
 * Nothing here gates access. Focus orders Home's sections and picks a default
 * filter; every module stays reachable for every answer (see
 * `docs/product/professional-profile.md`).
 *
 * Every closed set has a CHECK constraint in `0102` saying the same thing.
 * Dependency-free so client components, Zod schemas and server code can all
 * import it.
 */
import type { UserRole } from "./steps";

/* ── Departments ─────────────────────────────────────────────────────────── */

export const DEPARTMENTS = [
  "executive",
  "sales",
  "business_development",
  "marketing",
  "revenue_operations",
  "customer_success",
  "partnerships",
  "product",
  "engineering",
  "design",
  "data",
  "operations",
  "procurement",
  "supply_chain",
  "finance",
  "human_resources",
  "recruiting",
  "legal",
  "it_security",
  "consulting",
  "research",
  "investing",
  "education",
  "healthcare",
  "other",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const DEPARTMENT_LABELS: Record<Department, string> = {
  executive: "Leadership / Executive",
  sales: "Sales",
  business_development: "Business development",
  marketing: "Marketing",
  revenue_operations: "Revenue operations / Growth",
  customer_success: "Customer success / Account management",
  partnerships: "Partnerships / Alliances",
  product: "Product",
  engineering: "Engineering",
  design: "Design",
  data: "Data / Analytics",
  operations: "Operations",
  procurement: "Procurement / Purchasing",
  supply_chain: "Supply chain / Logistics",
  finance: "Finance / Accounting",
  human_resources: "People / HR",
  recruiting: "Recruiting / Talent",
  legal: "Legal / Compliance",
  it_security: "IT / Security",
  consulting: "Consulting / Agency",
  research: "Research / Science",
  investing: "Investing / Venture",
  education: "Education",
  healthcare: "Healthcare / Clinical",
  other: "Something else",
};

/* ── Seniority ───────────────────────────────────────────────────────────── */

export const SENIORITIES = [
  "owner",
  "c_level",
  "vp",
  "head",
  "director",
  "manager",
  "senior",
  "individual",
  "entry",
  "intern",
] as const;
export type Seniority = (typeof SENIORITIES)[number];

export const SENIORITY_LABELS: Record<Seniority, string> = {
  owner: "Founder / Owner",
  c_level: "C-level",
  vp: "Vice president",
  head: "Head of",
  director: "Director",
  manager: "Manager / Lead",
  senior: "Senior individual contributor",
  individual: "Individual contributor",
  entry: "Entry level / Associate",
  intern: "Intern / Student",
};

/* ── Employment type ─────────────────────────────────────────────────────── */

export const EMPLOYMENT_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "freelance",
  "self_employed",
  "advisor",
  "student",
  "between_roles",
] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  freelance: "Freelance",
  self_employed: "Self-employed / Owner",
  advisor: "Advisor / Board",
  student: "Student",
  between_roles: "Between roles",
};

/* ── Company facts ───────────────────────────────────────────────────────── */

export const COMPANY_SIZES = ["1", "2-10", "11-50", "51-200", "201-500", "501-1000", "1001-5000", "5001+"] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export const COMPANY_SIZE_LABELS: Record<CompanySize, string> = {
  "1": "Just me",
  "2-10": "2–10 people",
  "11-50": "11–50 people",
  "51-200": "51–200 people",
  "201-500": "201–500 people",
  "501-1000": "501–1,000 people",
  "1001-5000": "1,001–5,000 people",
  "5001+": "More than 5,000",
};

export const BUSINESS_TYPES = [
  "saas",
  "manufacturer",
  "distributor",
  "reseller",
  "marketplace",
  "agency",
  "consultancy",
  "professional_services",
  "hardware",
  "ecommerce",
  "retail",
  "staffing",
  "nonprofit",
  "public_sector",
  "investor",
  "other",
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  saas: "Software / SaaS",
  manufacturer: "Manufacturer",
  distributor: "Distributor / Wholesaler",
  reseller: "Reseller / VAR",
  marketplace: "Marketplace / Platform",
  agency: "Agency",
  consultancy: "Consultancy",
  professional_services: "Professional services",
  hardware: "Hardware / Devices",
  ecommerce: "E-commerce / D2C",
  retail: "Retail",
  staffing: "Staffing / Recruitment",
  nonprofit: "Non-profit",
  public_sector: "Government / Public sector",
  investor: "Investor / Fund",
  other: "Something else",
};

export const INDUSTRIES = [
  "software",
  "fintech",
  "crypto",
  "cybersecurity",
  "ai_ml",
  "electronics",
  "semiconductors",
  "telecom",
  "ecommerce_retail",
  "consumer_goods",
  "manufacturing",
  "industrial_automation",
  "automotive",
  "aerospace_defense",
  "energy",
  "climate",
  "logistics",
  "real_estate",
  "construction",
  "healthcare",
  "biotech_pharma",
  "medical_devices",
  "financial_services",
  "insurance",
  "education",
  "media",
  "gaming",
  "travel_hospitality",
  "food_agriculture",
  "professional_services",
  "staffing_hr",
  "legal",
  "government",
  "nonprofit",
  "other",
] as const;
export type Industry = (typeof INDUSTRIES)[number];

export const INDUSTRY_LABELS: Record<Industry, string> = {
  software: "Software",
  fintech: "Fintech / Payments",
  crypto: "Crypto / Web3",
  cybersecurity: "Cybersecurity",
  ai_ml: "AI / Machine learning",
  electronics: "Electronics / Hardware",
  semiconductors: "Semiconductors",
  telecom: "Telecom / Networking",
  ecommerce_retail: "E-commerce / Retail",
  consumer_goods: "Consumer goods",
  manufacturing: "Manufacturing",
  industrial_automation: "Industrial automation / Robotics",
  automotive: "Automotive / Mobility",
  aerospace_defense: "Aerospace / Defence",
  energy: "Energy / Utilities",
  climate: "Climate / Clean tech",
  logistics: "Logistics / Supply chain",
  real_estate: "Real estate / Proptech",
  construction: "Construction",
  healthcare: "Healthcare",
  biotech_pharma: "Biotech / Pharma",
  medical_devices: "Medical devices",
  financial_services: "Banking / Financial services",
  insurance: "Insurance",
  education: "Education / Edtech",
  media: "Media / Publishing",
  gaming: "Gaming / Entertainment",
  travel_hospitality: "Travel / Hospitality",
  food_agriculture: "Food / Agriculture",
  professional_services: "Professional services",
  staffing_hr: "Staffing / HR tech",
  legal: "Legal / Legaltech",
  government: "Government / Public sector",
  nonprofit: "Non-profit",
  other: "Something else",
};

/* ── Title catalog (for search; any title may also be typed) ─────────────── */

/**
 * Common titles across functions, for the search list. Not a whitelist: the
 * field accepts anything, and what is typed is what is saved.
 */
export const TITLE_SUGGESTIONS: readonly string[] = [
  // Leadership
  "Founder", "Co-founder", "Founder & CEO", "CEO", "COO", "CTO", "CFO", "CMO", "CRO", "CPO", "CIO", "CISO",
  "Chief Commercial Officer", "Chief People Officer", "President", "Managing Director", "General Manager",
  "Owner", "Partner", "Managing Partner", "Board Member", "Advisor",
  // Sales
  "Account Executive", "Senior Account Executive", "Enterprise Account Executive", "Sales Manager",
  "Head of Sales", "VP of Sales", "Sales Director", "Regional Sales Manager", "Inside Sales Representative",
  "Sales Development Representative (SDR)", "Business Development Representative (BDR)", "Sales Engineer",
  "Solutions Consultant", "Channel Sales Manager", "Key Account Manager", "Territory Manager",
  // Business development & partnerships
  "Business Development Manager", "Head of Business Development", "Partnerships Manager",
  "Head of Partnerships", "Alliances Manager", "Channel Partner Manager", "Strategic Partnerships Lead",
  // Marketing
  "Marketing Manager", "Head of Marketing", "VP of Marketing", "Growth Marketer", "Product Marketing Manager",
  "Demand Generation Manager", "Content Marketer", "Brand Manager", "Performance Marketing Manager",
  "Field Marketing Manager", "Marketing Operations Manager", "Community Manager",
  // RevOps & growth
  "Revenue Operations Manager", "Head of RevOps", "Sales Operations Manager", "Growth Lead", "GTM Engineer",
  // Customer success
  "Customer Success Manager", "Head of Customer Success", "Account Manager", "Implementation Manager",
  "Customer Support Lead",
  // Product, engineering, design, data
  "Product Manager", "Senior Product Manager", "Head of Product", "Software Engineer",
  "Senior Software Engineer", "Engineering Manager", "VP of Engineering", "Hardware Engineer",
  "Electronics Engineer", "Firmware Engineer", "DevOps Engineer", "Solutions Architect", "Product Designer",
  "UX Researcher", "Data Analyst", "Data Scientist", "Data Engineer", "Machine Learning Engineer",
  // Operations, procurement, supply chain
  "Operations Manager", "Head of Operations", "Chief of Staff", "Procurement Manager", "Head of Procurement",
  "VP of Procurement", "Chief Procurement Officer", "Procurement Specialist", "Purchasing Manager",
  "Buyer", "Senior Buyer", "Category Manager", "Sourcing Manager", "Vendor Manager", "Supply Chain Manager",
  "Logistics Manager", "Import / Export Manager", "Plant Manager", "Production Manager", "Quality Manager",
  // Finance, legal, IT
  "Finance Manager", "Controller", "Accountant", "Financial Analyst", "Legal Counsel", "General Counsel",
  "Compliance Manager", "IT Manager", "Security Engineer", "Head of IT",
  // People & recruiting
  "HR Manager", "Head of People", "HR Business Partner", "Recruiter", "Technical Recruiter",
  "Talent Acquisition Manager", "Head of Talent", "Recruitment Consultant", "Sourcer",
  // Consulting, agencies, investing, research
  "Consultant", "Management Consultant", "Agency Owner", "Account Director", "Freelancer",
  "Investor", "Venture Capitalist", "Angel Investor", "Analyst (Investing)", "Researcher",
  "Professor", "Teacher", "Doctor", "Student",
];

/** Up to `limit` suggestions for what has been typed: prefix matches first, then word matches. */
export function searchTitles(query: string, limit = 8): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts: string[] = [];
  const contains: string[] = [];
  for (const title of TITLE_SUGGESTIONS) {
    const t = title.toLowerCase();
    if (t.startsWith(q)) starts.push(title);
    else if (t.split(/[\s/&()-]+/).some((w) => w.startsWith(q)) || t.includes(q)) contains.push(title);
  }
  return [...starts, ...contains].slice(0, limit);
}

/* ── Reading a title ─────────────────────────────────────────────────────── */

const SENIORITY_RULES: readonly [RegExp, Seniority][] = [
  [/\b(intern|internship|trainee|student|apprentice)\b/, "intern"],
  [/\b(co-?founder|founder|owner|proprietor)\b/, "owner"],
  [/\bchief of staff\b/, "manager"],
  [/\b(chief|ceo|coo|cto|cfo|cmo|cro|cpo|cio|ciso|cso|cco|president|managing director|managing partner|general partner)\b/, "c_level"],
  [/\b(vp|svp|evp|avp|vice president)\b/, "vp"],
  [/\bhead of\b|\bhead\b/, "head"],
  [/\b(director|partner)\b/, "director"],
  [/\b(manager|lead|leader|supervisor|principal|general manager)\b/, "manager"],
  [/\b(senior|sr\.?|staff|expert|specialist ii|iii)\b/, "senior"],
  [/\b(junior|jr\.?|associate|assistant|coordinator|graduate|entry)\b/, "entry"],
];

/* Order matters: the first rule that matches wins, so specific functions come
   before the broad ones ("sales engineer" is sales, "sales operations" is
   revenue operations, "recruitment marketing" is recruiting). */
const DEPARTMENT_RULES: readonly [RegExp, Department][] = [
  [/\b(recruit\w*|talent|sourcer|headhunter|staffing)\b/, "recruiting"],
  [/\b(revops|revenue operations|sales operations|sales ops|gtm engineer|growth lead|growth operations|marketing operations)\b/, "revenue_operations"],
  [/\b(sdr|bdr|sales development|business development rep\w*)\b/, "sales"],
  [/\b(partnerships?|alliances?|channel partner|ecosystem)\b/, "partnerships"],
  [/\b(business development|bizdev|bd manager|bd lead)\b/, "business_development"],
  [/\b(procurement|purchasing|buyer|sourcing|category manager|vendor manager)\b/, "procurement"],
  [/\b(supply chain|logistics|import|export|warehouse|fulfil\w*|shipping)\b/, "supply_chain"],
  [/\b(key account|account director|cro|chief revenue officer|chief commercial officer|chief sales officer)\b/, "sales"],
  [/\b(cmo|chief marketing officer)\b/, "marketing"],
  [/\b(customer success|account manag\w*|implementation|onboarding specialist|customer support|support lead|client services)\b/, "customer_success"],
  [/\b(sales|account executive|\bae\b|seller|territory|key account|solutions consultant|presales|pre-sales|sales engineer)\b/, "sales"],
  [/\b(marketing|marketer|growth|brand|content|seo|demand gen\w*|community|communications|pr\b|social media)\b/, "marketing"],
  [/\b(product manager|product owner|head of product|product lead|cpo|vp of product|product management)\b/, "product"],
  [/\b(design\w*|ux|ui\b|researcher \(ux\))\b/, "design"],
  [/\b(data|analytics|machine learning|ml\b|bi\b|business intelligence)\b/, "data"],
  [/\b(security|ciso|infosec|it manager|head of it|cio|sysadmin|it\b)\b/, "it_security"],
  [/\b(engineer\w*|developer|devops|architect|cto|firmware|hardware|software|programmer|sre)\b/, "engineering"],
  [/\b(finance|financial|accountant|accounting|controller|cfo|treasury|fp&a|bookkeep\w*)\b/, "finance"],
  [/\b(hr\b|human resources|people|chief people|hrbp)\b/, "human_resources"],
  [/\b(legal|counsel|lawyer|attorney|compliance|paralegal)\b/, "legal"],
  [/\b(investor|venture|vc\b|angel|fund|private equity|investing)\b/, "investing"],
  [/\b(consultant|consulting|agency|freelanc\w*|advisor|adviser)\b/, "consulting"],
  [/\b(research\w*|scientist|phd|lab)\b/, "research"],
  [/\b(professor|teacher|lecturer|educator|tutor|student)\b/, "education"],
  [/\b(doctor|physician|nurse|clinician|pharmacist|dentist)\b/, "healthcare"],
  [/\banalyst\b/, "data"],
  [/\b(operations|ops\b|coo|chief of staff|plant manager|production|quality|facilities)\b/, "operations"],
  [/\b(ceo|founder|co-?founder|owner|president|managing director|general manager|board|partner|managing partner)\b/, "executive"],
];

/** Lowercased, with common abbreviations padded so word boundaries hold. */
function normalizeTitle(title: string): string {
  return ` ${title.toLowerCase().replace(/[,|]+/g, " ").replace(/\s+/g, " ").trim()} `;
}

export function seniorityOf(title: string): Seniority | null {
  const t = normalizeTitle(title);
  for (const [re, value] of SENIORITY_RULES) if (re.test(t)) return value;
  return t.trim() ? "individual" : null;
}

export function departmentOf(title: string): Department | null {
  const t = normalizeTitle(title);
  if (!t.trim()) return null;
  for (const [re, value] of DEPARTMENT_RULES) if (re.test(t)) return value;
  return "other";
}

/**
 * The Home layout a department and seniority suggest. Only a default: the
 * person can pick another, and it orders Home rather than limiting it.
 */
export function focusFor(department: Department | null, seniority: Seniority | null): UserRole {
  if (seniority === "owner" || (seniority === "c_level" && (department === "executive" || department === null))) return "founder";
  switch (department) {
    case "executive":
      return "founder";
    case "sales":
      return seniority === "entry" || seniority === "intern" ? "sdr" : "sales";
    case "business_development":
      return "sales";
    case "customer_success":
      return "sales";
    case "revenue_operations":
    case "data":
      return "revops";
    case "marketing":
      return "marketing";
    case "consulting":
      return "agency";
    case "recruiting":
    case "human_resources":
      return "recruiting";
    case "partnerships":
      return "partnerships";
    case "procurement":
    case "supply_chain":
      return "procurement";
    case "operations":
    case "finance":
    case "legal":
    case "it_security":
      return "operations";
    case "investing":
    case "research":
      return "marketing";
    default:
      return "gtm_generalist";
  }
}

export interface TitleReading {
  department: Department | null;
  seniority: Seniority | null;
  focus: UserRole;
}

/** Everything derived from a title, in one call. Deterministic, no network. */
export function readTitle(title: string): TitleReading {
  const department = departmentOf(title);
  const seniority = seniorityOf(title);
  /* A daily outreach queue is its own layout, whatever the seniority words say. */
  const sdr = /\b(sdr|bdr|sales development|business development rep\w*)\b/.test(normalizeTitle(title));
  return { department, seniority, focus: sdr ? "sdr" : focusFor(department, seniority) };
}

/* ── Reading a company from its own site's findings ──────────────────────── */

const BUSINESS_TYPE_RULES: readonly [RegExp, BusinessType][] = [
  [/\b(saas|software as a service|subscription software|cloud platform|api platform)\b/, "saas"],
  [/\b(marketplace|two-sided|connects buyers and sellers)\b/, "marketplace"],
  [/\b(manufactur\w*|factory|fabricat\w*|oem|odm|contract manufactur\w*)\b/, "manufacturer"],
  [/\b(distribut\w*|wholesal\w*)\b/, "distributor"],
  [/\b(reseller|value-added reseller|var\b|system integrator)\b/, "reseller"],
  [/\b(staffing|recruitment agency|talent agency|placement)\b/, "staffing"],
  [/\b(agency)\b/, "agency"],
  [/\b(consult\w*|advisory)\b/, "consultancy"],
  [/\b(hardware|devices?|wallets?|sensors?|modules?|boards?)\b/, "hardware"],
  [/\b(e-?commerce|online store|d2c|direct to consumer|dtc)\b/, "ecommerce"],
  [/\b(software|app|platform)\b/, "saas"],
  [/\b(services|firm)\b/, "professional_services"],
];

const INDUSTRY_RULES: readonly [RegExp, Industry][] = [
  [/\b(crypto\w*|blockchain|web3|bitcoin|defi|self-custody|digital assets?)\b/, "crypto"],
  [/\b(semiconductor\w*|chips?|silicon|wafer)\b/, "semiconductors"],
  [/\b(cyber\w*|security|soc 2|iso 27001|threat|zero trust|penetration)\b/, "cybersecurity"],
  [/\b(payments?|fintech|lending|banking-as-a-service|card issuing)\b/, "fintech"],
  [/\b(ai|machine learning|llm|computer vision|generative)\b/, "ai_ml"],
  [/\b(electronics?|pcb|hardware|embedded|iot|gpu|devices?)\b/, "electronics"],
  [/\b(robot\w*|automation|plc|industrial)\b/, "industrial_automation"],
  [/\b(logistics|freight|shipping|warehous\w*|supply chain)\b/, "logistics"],
  [/\b(biotech|pharma\w*|drug|clinical trials?)\b/, "biotech_pharma"],
  [/\b(medical devices?|medtech)\b/, "medical_devices"],
  [/\b(health\w*|patients?|hospitals?|clinic\w*)\b/, "healthcare"],
  [/\b(insur\w*)\b/, "insurance"],
  [/\b(bank\w*|wealth|asset management|financial services)\b/, "financial_services"],
  [/\b(solar|energy|battery|batteries|grid|utilities)\b/, "energy"],
  [/\b(climate|carbon|sustainab\w*|clean ?tech)\b/, "climate"],
  [/\b(real estate|property|proptech)\b/, "real_estate"],
  [/\b(construction|contractors?|building materials)\b/, "construction"],
  [/\b(automotive|vehicles?|ev\b|mobility)\b/, "automotive"],
  [/\b(aerospace|defen[cs]e|aviation|satellites?)\b/, "aerospace_defense"],
  [/\b(telecom\w*|networking|5g|isp)\b/, "telecom"],
  [/\b(education|edtech|schools?|universit\w*|learning)\b/, "education"],
  [/\b(recruit\w*|staffing|hr tech|payroll|hiring)\b/, "staffing_hr"],
  [/\b(legal|law firms?|contracts? management)\b/, "legal"],
  [/\b(games?|gaming|esports)\b/, "gaming"],
  [/\b(media|publish\w*|news|content creators?)\b/, "media"],
  [/\b(travel|hotels?|hospitality|restaurants?)\b/, "travel_hospitality"],
  [/\b(food|agri\w*|farm\w*)\b/, "food_agriculture"],
  [/\b(retail|e-?commerce|shopify|online stores?)\b/, "ecommerce_retail"],
  [/\b(consumer goods|cpg|fmcg)\b/, "consumer_goods"],
  [/\b(manufactur\w*)\b/, "manufacturing"],
  [/\b(saas|software|crm|erp|platform)\b/, "software"],
];

/**
 * A first guess at the company's industry and business type from what its own
 * site said (the `sells` and `business_model` findings). Shown as a prefill
 * the person confirms or changes; null when nothing matched, never a guess.
 */
export function readCompany(text: string): { industry: Industry | null; businessType: BusinessType | null } {
  const t = ` ${text.toLowerCase()} `;
  const industry = INDUSTRY_RULES.find(([re]) => re.test(t))?.[1] ?? null;
  const businessType = BUSINESS_TYPE_RULES.find(([re]) => re.test(t))?.[1] ?? null;
  return { industry, businessType };
}

/* ── Guards ──────────────────────────────────────────────────────────────── */

const isOneOf =
  <T extends string>(set: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (set as readonly string[]).includes(v);

export const isDepartment = isOneOf(DEPARTMENTS);
export const isSeniority = isOneOf(SENIORITIES);
export const isEmploymentType = isOneOf(EMPLOYMENT_TYPES);
export const isCompanySize = isOneOf(COMPANY_SIZES);
export const isBusinessType = isOneOf(BUSINESS_TYPES);
export const isIndustry = isOneOf(INDUSTRIES);

/** At most this many specialisations, each at most `MAX_SPECIALIZATION_CHARS`. */
export const MAX_SPECIALIZATIONS = 8;
export const MAX_SPECIALIZATION_CHARS = 60;
export const MAX_TITLE_CHARS = 120;
