/**
 * GEO Fix Plan Engine — Industry-Aware
 * Generates a personalised, industry-specific execution plan from brand signals
 * and pillar scores. Does NOT use live APIs — all output is framework-based.
 */

import type {
  BrandProfile,
  GEOAnalysis,
  FixItem,
  EngineFix,
  CopyBlock,
  FixPlanResult,
  FixCategory,
  FixGroup,
  EngineId,
} from "@/types";

// ── Industry Profile ────────────────────────────────────────────
interface IndustryProfile {
  label: string;
  serviceTermShort: string;       // e.g. "staffing and recruitment"
  serviceTermFull: string;        // e.g. "staffing, recruitment, and workforce solutions"
  serviceList: string[];          // specific services offered
  audienceTerm: string;           // e.g. "employers, HR leaders, and SMEs"
  audienceList: string[];         // specific audience segments
  geoContext: string;             // geographic focus
  faqQuestions: string[];         // 7 FAQ question templates ([COMPANY] / [COUNTRY] replaced later)
  faqAnswers: string[];           // matching answer templates
  schemaType: string;             // additional @type to add alongside Organization
  schemaFieldsBlock: string;      // extra schema fields as a formatted string block
  directorySuggestions: string;   // comma-separated directories relevant to industry
  certNote: string;               // note about certifications to mention
  copyWarning: string;            // copy quality warning for the block cards
  pageAbout: string;              // "About Us page — 'Who We Are' section"
  pageServices: string;           // "Recruitment Services page / Staffing page"
  pageFAQ: string;                // "Recruitment FAQ page / Homepage FAQ section"
  pageSchema: string;             // "Homepage <head> — Organization / ProfessionalService schema"
  pageAwards: string;             // "About Us — Accreditations section"
  pageCases: string;              // "Case Studies / Success Stories page"
  pageDefinition: string;         // "Homepage — hero paragraph"
}

// ── Industry Profiles Data ──────────────────────────────────────
const PROFILES: Record<string, IndustryProfile> = {

  staffing: {
    label: "Staffing & Recruitment",
    serviceTermShort: "staffing and recruitment",
    serviceTermFull: "staffing, recruitment, and workforce solutions",
    serviceList: [
      "permanent recruitment",
      "temporary and contract staffing",
      "payroll outsourcing",
      "employer-of-record (EOR) support",
      "HR outsourcing",
      "workforce transformation consulting",
      "executive search",
    ],
    audienceTerm: "employers, HR leaders, SMEs, and business owners",
    audienceList: [
      "HR directors and managers",
      "hiring managers and talent acquisition teams",
      "SME business owners",
      "regional HR and operations heads",
      "CFOs managing workforce costs",
    ],
    geoContext: "Singapore and Southeast Asia",
    faqQuestions: [
      "What recruitment services does [COMPANY] provide?",
      "Does [COMPANY] support temporary and contract staffing?",
      "Does [COMPANY] provide payroll outsourcing services?",
      "Does [COMPANY] support employer-of-record (EOR) arrangements?",
      "What industries and employers does [COMPANY] serve?",
      "How does [COMPANY] support workforce transformation?",
      "Where does [COMPANY] operate?",
    ],
    faqAnswers: [
      "[COMPANY] provides permanent recruitment, temporary and contract staffing, payroll outsourcing, and employer-of-record services across [COUNTRY] and Southeast Asia.",
      "Yes. [COMPANY] offers flexible temporary and contract staffing solutions that allow businesses to scale workforce quickly without long-term headcount commitments.",
      "Yes. [COMPANY]'s payroll outsourcing service handles salary processing, statutory contributions (CPF/EPF/SOCSO), compliance reporting, and payslip generation.",
      "Yes. [COMPANY] supports employer-of-record (EOR) arrangements, enabling companies to hire staff in [COUNTRY] without establishing a local entity.",
      "[COMPANY] serves employers across technology, financial services, manufacturing, retail, healthcare, and professional services sectors across [COUNTRY] and the region.",
      "[COMPANY] supports workforce transformation through flexible staffing models, skills-based hiring advisory, and HR strategy consulting.",
      "[COMPANY] is headquartered in [COUNTRY] and operates across Singapore, Malaysia, Thailand, Philippines, and Indonesia.",
    ],
    schemaType: "ProfessionalService",
    schemaFieldsBlock: `  "serviceType": "Staffing and Recruitment Services",
  "areaServed": ["Singapore", "Malaysia", "Thailand", "Philippines", "Indonesia"],
  "knowsAbout": [
    "permanent recruitment",
    "temporary staffing",
    "payroll outsourcing",
    "employer of record",
    "HR outsourcing",
    "contract staffing"
  ],
  "memberOf": {
    "@type": "Organization",
    "name": "[e.g. Singapore Staffing Association or equivalent industry body]"
  }`,
    directorySuggestions:
      "LinkedIn, JobStreet, Indeed, Clutch, Singapore Staffing Association directory, MOM registered EA listings, JobsDB, Glassdoor",
    certNote:
      "Mention your EA License number (e.g. Singapore MOM EA licence), ISO certifications, industry memberships (e.g. Singapore Staffing Association), and any compliance accreditations.",
    copyWarning:
      "Replace all [placeholders] with your actual services, EA licence details, client sectors, founding year, team size, and geographic coverage. Do not publish placeholder text.",
    pageAbout: "About Us page — 'Who We Are' opening section",
    pageServices: "Recruitment Services page, Staffing Solutions page, or Payroll Outsourcing page",
    pageFAQ: "Homepage FAQ section or a dedicated Recruitment & Staffing FAQs page",
    pageSchema: "Homepage <head> — Organization + ProfessionalService schema block",
    pageAwards: "About Us page — 'Awards, Accreditations & Memberships' section",
    pageCases: "Case Studies page or 'Success Stories' section",
    pageDefinition: "Homepage — hero paragraph and 'What We Do' intro section",
  },

  technology: {
    label: "Technology",
    serviceTermShort: "technology solutions",
    serviceTermFull: "technology products, software, and digital solutions",
    serviceList: [
      "software development",
      "cloud infrastructure and SaaS",
      "IT consulting and implementation",
      "cybersecurity solutions",
      "system integration",
      "digital transformation advisory",
      "technical support and managed services",
    ],
    audienceTerm: "CTOs, IT managers, product teams, and enterprise technology buyers",
    audienceList: [
      "CTOs and CIOs",
      "IT managers and system administrators",
      "product managers and engineering leads",
      "enterprise procurement and vendor teams",
      "startups and scale-up founders",
    ],
    geoContext: "[your primary market] and [additional markets]",
    faqQuestions: [
      "What technology solutions does [COMPANY] offer?",
      "Which industries does [COMPANY] serve?",
      "Does [COMPANY] offer cloud-based or SaaS solutions?",
      "How does [COMPANY] approach implementation and onboarding?",
      "What support does [COMPANY] provide after deployment?",
      "Is [COMPANY]'s solution scalable for enterprise?",
      "Where is [COMPANY] headquartered?",
    ],
    faqAnswers: [
      "[COMPANY] offers [software/cloud/SaaS] solutions designed to help [target audience] [achieve outcome].",
      "[COMPANY] serves clients across [list 3-4 industries] in [COUNTRY] and [region].",
      "Yes. [COMPANY]'s [product] is cloud-native and accessible from any device. [Add SaaS or subscription details here.]",
      "[COMPANY] follows a structured implementation process: discovery, configuration, data migration, user training, and go-live support.",
      "[COMPANY] provides [support tier, e.g. 24/7] technical support with [SLA response time] guaranteed response times.",
      "Yes. [COMPANY]'s platform scales from [small team size] to enterprise deployments with [large team size] concurrent users.",
      "[COMPANY] is headquartered in [COUNTRY] with [offices/clients/partners] across [regions].",
    ],
    schemaType: "SoftwareApplication",
    schemaFieldsBlock: `  "applicationCategory": "[BusinessApplication / SaaSPlatform / WebApplication]",
  "operatingSystem": "Web-based",
  "offers": {
    "@type": "Offer",
    "priceCurrency": "[Currency]",
    "description": "[Brief pricing model description]"
  }`,
    directorySuggestions: "G2, Capterra, Product Hunt, Crunchbase, Gartner Peer Insights, Trustpilot, LinkedIn",
    certNote:
      "Mention ISO 27001, SOC 2 Type II, GDPR compliance, relevant cloud certifications (AWS, Azure, GCP partner status), or industry-specific compliance frameworks.",
    copyWarning:
      "Replace all [placeholders] with your specific product name, technology stack, client industries, pricing model, and key differentiators. Add real case study data where indicated.",
    pageAbout: "About Us page — 'Our Story' or 'Mission & Vision' section",
    pageServices: "Products page, Solutions page, or Features page",
    pageFAQ: "FAQ page or Product FAQ section",
    pageSchema: "Homepage <head> — Organization + SoftwareApplication schema block",
    pageAwards: "About Us — 'Recognition & Awards' section",
    pageCases: "Customer Stories page or Case Studies page",
    pageDefinition: "Homepage — hero headline and product description paragraph",
  },

  consulting: {
    label: "Consulting",
    serviceTermShort: "consulting and advisory",
    serviceTermFull: "management consulting, strategy advisory, and implementation services",
    serviceList: [
      "management consulting",
      "strategy and planning advisory",
      "process improvement and transformation",
      "change management",
      "operational efficiency consulting",
      "market entry and growth strategy",
      "executive advisory services",
    ],
    audienceTerm: "C-suite executives, VPs, and business leaders",
    audienceList: [
      "CEOs and Managing Directors",
      "CFOs and COOs",
      "VPs of Strategy and Operations",
      "Board members and business owners",
      "Division heads in mid-to-large organisations",
    ],
    geoContext: "[your primary market]",
    faqQuestions: [
      "What consulting services does [COMPANY] provide?",
      "Who does [COMPANY] typically work with?",
      "What is [COMPANY]'s approach to strategy consulting?",
      "What industries does [COMPANY] have expertise in?",
      "How long does a typical engagement with [COMPANY] last?",
      "Does [COMPANY] provide implementation support after strategy delivery?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] provides management consulting, strategy advisory, and transformation services to [target clients] in [COUNTRY].",
      "[COMPANY] typically works with [C-suite executives / mid-market businesses / specific sector clients] seeking [outcome].",
      "[COMPANY] uses a [describe methodology — e.g. data-driven / structured / collaborative] approach, starting with a diagnostic phase and delivering [output].",
      "[COMPANY] has deep expertise in [list 3-4 industries or sectors].",
      "Engagement duration varies by project scope. Typical engagements run from [X weeks] to [X months].",
      "Yes. [COMPANY] provides hands-on implementation support to ensure strategy recommendations are successfully executed.",
      "[COMPANY] is headquartered in [COUNTRY] and advises clients across [regions].",
    ],
    schemaType: "ProfessionalService",
    schemaFieldsBlock: `  "serviceType": "Management Consulting and Advisory Services",
  "areaServed": "[Your region or country list]",
  "knowsAbout": ["strategy consulting", "change management", "process improvement", "operational transformation"]`,
    directorySuggestions: "LinkedIn, Clutch, Expertise.com, UpCity, professional association directories",
    certNote:
      "Mention professional qualifications (MBA, CPA, PRINCE2, PMP), industry framework certifications, or recognised methodology partnerships.",
    copyWarning:
      "Replace placeholders with your real consulting specialisations, methodology, typical client profile, and proven outcomes. Generic consulting copy has very low AI citation value.",
    pageAbout: "About Us page — 'Our Expertise' or 'Why We Are Different' section",
    pageServices: "Services page or Consulting Practices page",
    pageFAQ: "FAQ section on Services page or standalone FAQs page",
    pageSchema: "Homepage <head> — Organization + ProfessionalService schema block",
    pageAwards: "About Us — 'Credentials & Recognitions' section",
    pageCases: "Case Studies page or 'Client Outcomes' section",
    pageDefinition: "Homepage — 'What We Do' or 'How We Help' opening paragraph",
  },

  finance: {
    label: "Finance & Accounting",
    serviceTermShort: "financial services",
    serviceTermFull: "financial services, accounting, and advisory",
    serviceList: [
      "financial planning and advisory",
      "accounting and bookkeeping",
      "tax preparation and compliance",
      "audit and assurance",
      "investment advisory",
      "risk management and compliance",
      "corporate finance and M&A advisory",
    ],
    audienceTerm: "business owners, CFOs, investors, and individuals seeking financial guidance",
    audienceList: [
      "SME business owners",
      "CFOs and financial controllers",
      "high-net-worth individuals",
      "startups and growth companies",
      "corporate finance and M&A teams",
    ],
    geoContext: "[your country and region]",
    faqQuestions: [
      "What financial services does [COMPANY] provide?",
      "Does [COMPANY] work with SMEs or large corporations?",
      "What accounting software does [COMPANY] support?",
      "Does [COMPANY] handle tax filing and compliance?",
      "How are [COMPANY]'s fees structured?",
      "Is [COMPANY] licensed and regulated?",
      "Where does [COMPANY] operate?",
    ],
    faqAnswers: [
      "[COMPANY] provides [list 2-3 key services] to [target client types] in [COUNTRY].",
      "[COMPANY] works with both SMEs and larger corporations. Our services are tailored to [specific client need].",
      "[COMPANY] supports [Xero / QuickBooks / MYOB / SAP / other] accounting platforms.",
      "Yes. [COMPANY] handles [tax filing, GST/VAT compliance, annual returns] across [COUNTRY] and [region].",
      "[COMPANY] offers [fixed fee / hourly / retainer-based] pricing. Contact us for a no-obligation quote.",
      "Yes. [COMPANY] is [licensed/regulated] by [regulatory body] in [COUNTRY]. [Add licence number/reference.]",
      "[COMPANY] is headquartered in [COUNTRY] and serves clients across [regions].",
    ],
    schemaType: "FinancialService",
    schemaFieldsBlock: `  "serviceType": "Financial and Accounting Services",
  "areaServed": "[Your country and region]",
  "knowsAbout": ["accounting", "tax compliance", "financial advisory", "audit", "bookkeeping"],
  "regulatoryBody": "[Relevant regulatory authority, e.g. ACRA, ICAEW, CPA Australia]"`,
    directorySuggestions:
      "LinkedIn, Clutch, Trustpilot, professional accounting body directories, local business chambers",
    certNote:
      "Mention professional certifications (CPA, CFA, ACCA, CA), regulatory licences, professional body memberships, and any audit/quality accreditations.",
    copyWarning:
      "Replace placeholders with your actual licence details, regulatory body affiliation, real service areas, and fee structure. Financial services copy must be accurate and compliant.",
    pageAbout: "About Us page — 'Our Qualifications' or 'Meet the Team' section",
    pageServices: "Services page listing individual service categories",
    pageFAQ: "FAQ section or 'Common Questions' page",
    pageSchema: "Homepage <head> — Organization + FinancialService schema block",
    pageAwards: "About Us — 'Credentials & Accreditations' section",
    pageCases: "Client Success Stories or Case Studies page",
    pageDefinition: "Homepage — opening description paragraph",
  },

  healthcare: {
    label: "Healthcare",
    serviceTermShort: "healthcare services",
    serviceTermFull: "healthcare, medical, and wellness services",
    serviceList: [
      "primary care and consultations",
      "specialist medical services",
      "preventive health and wellness",
      "diagnostic and laboratory services",
      "telehealth and remote consultations",
      "chronic disease management",
      "health screening programmes",
    ],
    audienceTerm: "patients, healthcare providers, and organisations seeking medical services",
    audienceList: [
      "individual patients",
      "corporate wellness programme managers",
      "insurance providers",
      "healthcare administrators",
      "caregivers and family decision-makers",
    ],
    geoContext: "[your city and region]",
    faqQuestions: [
      "What medical services does [COMPANY] provide?",
      "Does [COMPANY] accept walk-ins or require appointments?",
      "What health screening packages does [COMPANY] offer?",
      "Does [COMPANY] provide telehealth or virtual consultations?",
      "What insurance panels is [COMPANY] on?",
      "Where is [COMPANY] located?",
      "How do I make an appointment at [COMPANY]?",
    ],
    faqAnswers: [
      "[COMPANY] provides [list 2-3 key services] to [patients/corporate clients] in [COUNTRY].",
      "[COMPANY] accepts [walk-ins during operating hours / appointments only]. Operating hours: [days and times].",
      "[COMPANY] offers health screening packages including [package types]. Prices start from [price range].",
      "Yes. [COMPANY] provides virtual consultations via [platform]. Book online at [website URL].",
      "[COMPANY] is on the [list insurance panels — e.g. Great Eastern, AIA, Prudential] panels.",
      "[COMPANY] is located at [address]. [Add nearest transport or landmark.]",
      "You can book an appointment via [website/phone/app]. Call us at [phone number].",
    ],
    schemaType: "MedicalOrganization",
    schemaFieldsBlock: `  "medicalSpecialty": "[e.g. GeneralPractice, Cardiology, Dermatology]",
  "hasMap": "[Google Maps URL]",
  "openingHours": "Mo-Fr 08:00-18:00",
  "telephone": "[+country-code number]",
  "areaServed": "[City/Region]"`,
    directorySuggestions:
      "Google Business Profile, Healthhub (Singapore), DoctorAnywhere, MyMedic, Zocdoc, LinkedIn, relevant health authority directories",
    certNote:
      "Mention medical registration (e.g. Singapore Medical Council registration number), clinic licence, specialist accreditation, or hospital affiliations.",
    copyWarning:
      "Healthcare copy requires accuracy and regulatory compliance. Replace all placeholders with real medical credentials, services, pricing, and location. Do not make unsubstantiated health claims.",
    pageAbout: "About Us page — 'Our Doctors' or 'About the Clinic' section",
    pageServices: "Medical Services page listing individual treatment areas",
    pageFAQ: "Patient FAQ page or 'Common Questions' section",
    pageSchema: "Homepage <head> — Organization + MedicalOrganization schema block",
    pageAwards: "About Us — 'Accreditations & Affiliations' section",
    pageCases: "Patient Testimonials section (with consent)",
    pageDefinition: "Homepage — clinic overview paragraph",
  },

  legal: {
    label: "Legal Services",
    serviceTermShort: "legal services",
    serviceTermFull: "legal advisory, representation, and compliance services",
    serviceList: [
      "corporate and commercial law",
      "contract drafting and review",
      "employment and labour law",
      "litigation and dispute resolution",
      "intellectual property",
      "mergers and acquisitions",
      "regulatory compliance advisory",
    ],
    audienceTerm: "businesses, entrepreneurs, and individuals requiring legal counsel",
    audienceList: [
      "SME business owners",
      "corporate general counsel",
      "entrepreneurs and startup founders",
      "HR teams requiring employment law advice",
      "individuals with personal legal matters",
    ],
    geoContext: "[your jurisdiction]",
    faqQuestions: [
      "What areas of law does [COMPANY] specialise in?",
      "Does [COMPANY] work with businesses or individuals?",
      "What is [COMPANY]'s approach to contract review?",
      "Does [COMPANY] handle employment law matters?",
      "How does [COMPANY] charge for legal services?",
      "Is [COMPANY] regulated and licensed to practise?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] specialises in [list 2-3 practice areas] for [target clients] in [COUNTRY].",
      "[COMPANY] works with both businesses and individuals. [Describe your primary focus.]",
      "[COMPANY] reviews contracts to identify risks, ambiguities, and unfavourable clauses, providing [a written report / tracked changes / a consultation].",
      "Yes. [COMPANY]'s employment law practice covers [employment contracts, wrongful dismissal, retrenchment, MOM compliance].",
      "[COMPANY] charges on a [fixed fee / hourly / retainer] basis depending on the matter. Contact us for a fee estimate.",
      "Yes. [COMPANY] is regulated by [e.g. Singapore Law Society / relevant bar association]. [Add registration number.]",
      "[COMPANY] is based in [COUNTRY] and advises clients on [jurisdiction] law.",
    ],
    schemaType: "LegalService",
    schemaFieldsBlock: `  "serviceType": "Legal Advisory and Representation",
  "areaServed": "[Your jurisdiction and region]",
  "knowsAbout": ["corporate law", "employment law", "contract review", "dispute resolution", "compliance"]`,
    directorySuggestions:
      "LinkedIn, Avvo, Chambers and Partners, Legal 500, Law Society directories, FindLaw",
    certNote:
      "Mention bar admissions, practising certificates, law society memberships, specialist accreditations (e.g. accredited mediator, notary public), and any ranking in Chambers or Legal 500.",
    copyWarning:
      "Legal services copy is regulated in most jurisdictions. Replace placeholders with real credentials, practice areas, and jurisdictions. Do not make guarantees about outcomes.",
    pageAbout: "About Us page — 'Our Lawyers' or 'About the Firm' section",
    pageServices: "Practice Areas page with individual service category pages",
    pageFAQ: "FAQ section or 'Client Questions' page",
    pageSchema: "Homepage <head> — Organization + LegalService schema block",
    pageAwards: "About Us — 'Rankings & Recognitions' section",
    pageCases: "Notable Matters page (subject to confidentiality)",
    pageDefinition: "Homepage — opening practice description paragraph",
  },

  education: {
    label: "Education & Training",
    serviceTermShort: "education and training",
    serviceTermFull: "educational programmes, professional training, and skills development",
    serviceList: [
      "professional certification courses",
      "corporate training programmes",
      "e-learning and online courses",
      "workshops and seminars",
      "skills development and upskilling",
      "mentorship and coaching",
      "continuing education for professionals",
    ],
    audienceTerm: "students, working professionals, and organisations seeking workforce development",
    audienceList: [
      "working professionals seeking upskilling",
      "fresh graduates and career changers",
      "HR and L&D managers sourcing training",
      "corporate training procurement teams",
      "individuals seeking professional certifications",
    ],
    geoContext: "[your country and online reach]",
    faqQuestions: [
      "What courses and programmes does [COMPANY] offer?",
      "Are [COMPANY]'s courses accredited or certified?",
      "Can organisations enrol employees in bulk?",
      "Are [COMPANY]'s courses available online?",
      "How long do [COMPANY]'s programmes typically take?",
      "What level of experience is required to join [COMPANY]'s programmes?",
      "How do I enrol at [COMPANY]?",
    ],
    faqAnswers: [
      "[COMPANY] offers [list 2-3 key programme types] in [subject areas] for [target learners].",
      "Yes. [COMPANY]'s programmes are [accredited by / certified through] [body name]. Completers receive [certificate type].",
      "Yes. [COMPANY] offers corporate group enrolments with [customised / bulk pricing]. Contact us at [email] for a group booking.",
      "Yes. [COMPANY] offers [fully online / blended / in-person] delivery. [Add any LMS platform details.]",
      "Programme duration ranges from [X days / weeks / months] depending on the course level.",
      "[COMPANY]'s programmes are suitable for [entry level / intermediate / senior] professionals with [no prerequisites / X years experience].",
      "Enrol online at [website URL] or contact us at [email / phone].",
    ],
    schemaType: "EducationalOrganization",
    schemaFieldsBlock: `  "educationalCredentialAwarded": "[Certificate / Diploma / Professional Qualification]",
  "areaServed": "[Your country and online reach]",
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "[COMPANY] Training Catalogue"
  }`,
    directorySuggestions:
      "LinkedIn Learning directory, Coursera, SkillsFuture (Singapore), MySkillsFuture, Course Report, Eventbrite, CourseHorse",
    certNote:
      "Mention accreditations from educational authorities (e.g. SkillsFuture WSQ, CPD accreditation, university partnerships), and any government-subsidised programme approvals.",
    copyWarning:
      "Replace placeholders with real course names, accreditation bodies, duration, pricing, and eligibility criteria. Include real enrolment numbers or graduate outcomes where available.",
    pageAbout: "About Us page — 'Our Approach' or 'Why Learn With Us' section",
    pageServices: "Courses page with individual course/programme pages",
    pageFAQ: "Student FAQ page or 'Course Questions' section",
    pageSchema: "Homepage <head> — Organization + EducationalOrganization schema block",
    pageAwards: "About Us — 'Accreditations & Partners' section",
    pageCases: "Graduate Success Stories or Alumni page",
    pageDefinition: "Homepage — 'What We Offer' opening paragraph",
  },

  marketing: {
    label: "Marketing & Digital Agency",
    serviceTermShort: "marketing and digital services",
    serviceTermFull: "digital marketing, content, and brand growth services",
    serviceList: [
      "search engine optimisation (SEO)",
      "paid media and PPC advertising",
      "content marketing and strategy",
      "social media management",
      "email marketing and automation",
      "web design and development",
      "brand strategy and positioning",
    ],
    audienceTerm: "business owners, marketing managers, and growth-focused brands",
    audienceList: [
      "SME and mid-market business owners",
      "marketing directors and CMOs",
      "e-commerce brands seeking growth",
      "B2B companies scaling pipeline",
      "startups building brand awareness",
    ],
    geoContext: "[your primary market]",
    faqQuestions: [
      "What marketing services does [COMPANY] offer?",
      "Does [COMPANY] work with SMEs or enterprise brands?",
      "How does [COMPANY] approach SEO?",
      "What results can clients expect from [COMPANY]?",
      "How does [COMPANY] report on campaign performance?",
      "What industries does [COMPANY] have experience in?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] offers [list 2-3 key services] to help [target clients] [achieve specific growth outcomes].",
      "[COMPANY] works with both SMEs and growing brands. Our services scale from [entry package] to full-service retainers.",
      "[COMPANY] takes a [data-driven / content-led / technical] approach to SEO, combining [keyword strategy / on-page / link building / GEO optimisation].",
      "Results vary by client and campaign. [COMPANY] clients have seen [e.g. X% increase in organic traffic / Y% improvement in lead volume — use real data].",
      "[COMPANY] provides [monthly / weekly] performance reports via [dashboard / PDF / client portal], covering [key metrics].",
      "[COMPANY] has worked with clients across [list 3-4 industries].",
      "[COMPANY] is based in [COUNTRY] and works with clients [locally and internationally].",
    ],
    schemaType: "ProfessionalService",
    schemaFieldsBlock: `  "serviceType": "Digital Marketing and Advertising Agency",
  "areaServed": "[Your market — country or global]",
  "knowsAbout": ["SEO", "content marketing", "paid advertising", "social media", "brand strategy", "GEO optimisation"]`,
    directorySuggestions:
      "Clutch, G2, Agency Spotter, UpCity, Google Partner directory, Meta Business Partner directory, LinkedIn",
    certNote:
      "Mention Google Partner or Premier Partner status, Meta Business Partner, HubSpot certifications, awards (e.g. Campaign Asia, Drum Awards), and client case study results.",
    copyWarning:
      "Replace placeholders with real client results (with permission), specific service capabilities, named team credentials, and proven methodologies. Generic agency copy is low-trust for AI citation.",
    pageAbout: "About Us page — 'Our Team' or 'How We Work' section",
    pageServices: "Services page with individual service category pages",
    pageFAQ: "FAQ page or 'Agency Questions' section",
    pageSchema: "Homepage <head> — Organization + ProfessionalService schema block",
    pageAwards: "About Us — 'Awards & Partnerships' section",
    pageCases: "Case Studies page with real client examples",
    pageDefinition: "Homepage — agency positioning headline and intro paragraph",
  },

  ecommerce: {
    label: "E-Commerce",
    serviceTermShort: "e-commerce and online retail",
    serviceTermFull: "online retail, product sales, and e-commerce solutions",
    serviceList: [
      "online product sales and catalogue",
      "direct-to-consumer (DTC) retail",
      "marketplace presence (Shopee, Lazada, Amazon)",
      "subscription and membership services",
      "wholesale and B2B ordering",
      "custom or made-to-order products",
      "international shipping and fulfilment",
    ],
    audienceTerm: "online shoppers, B2B buyers, and marketplace customers",
    audienceList: [
      "individual online shoppers",
      "B2B bulk buyers and wholesalers",
      "subscription subscribers",
      "gift and occasion purchasers",
      "international customers",
    ],
    geoContext: "[your country and shipping regions]",
    faqQuestions: [
      "What products does [COMPANY] sell?",
      "Where does [COMPANY] ship to?",
      "What is [COMPANY]'s return policy?",
      "How long does delivery take?",
      "Does [COMPANY] sell on marketplaces like Shopee or Lazada?",
      "Does [COMPANY] offer wholesale or bulk orders?",
      "How do I contact [COMPANY] customer service?",
    ],
    faqAnswers: [
      "[COMPANY] sells [product categories] online at [website URL] and through [marketplaces].",
      "[COMPANY] ships to [list countries / regions]. Free shipping is available for orders over [amount].",
      "[COMPANY] accepts returns within [X days] for [unused / original condition] items. [Add exceptions.]",
      "Standard delivery takes [X-X business days]. Express options are available at checkout.",
      "Yes. [COMPANY] is available on [Shopee / Lazada / Amazon / other].",
      "Yes. [COMPANY] offers wholesale pricing for orders above [MOQ]. Contact us at [email] for a wholesale quote.",
      "Reach [COMPANY] customer service via [email / chat / phone] during [hours].",
    ],
    schemaType: "OnlineStore",
    schemaFieldsBlock: `  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "[COMPANY] Product Catalogue"
  },
  "shippingDetails": {
    "@type": "OfferShippingDetails",
    "shippingDestination": {"@type": "DefinedRegion", "name": "[Your shipping regions]"}
  }`,
    directorySuggestions:
      "Google Merchant Centre, Facebook Shops, Instagram Shopping, Shopee, Lazada, Trustpilot, Yelp, Google Business Profile",
    certNote:
      "Mention payment security (PCI DSS), SSL certificate, money-back guarantee, trust badges, and any product certifications or quality marks.",
    copyWarning:
      "Replace placeholders with real product names, pricing, shipping zones, and return policy details. E-commerce copy should be specific and verifiable.",
    pageAbout: "About Us page — 'Our Story' or 'Why Shop With Us' section",
    pageServices: "Product Category pages or Shop page",
    pageFAQ: "FAQ / Help Centre page",
    pageSchema: "Homepage <head> — Organization + OnlineStore + Product schema",
    pageAwards: "Homepage trust section — 'Trusted by X customers'",
    pageCases: "Customer Reviews section or Testimonials page",
    pageDefinition: "Homepage — brand tagline and product positioning paragraph",
  },

  "real-estate": {
    label: "Real Estate",
    serviceTermShort: "real estate services",
    serviceTermFull: "property sales, leasing, and real estate advisory",
    serviceList: [
      "residential property sales and purchases",
      "commercial property leasing and sales",
      "property investment advisory",
      "property management",
      "rental and tenancy services",
      "real estate market research and valuation",
      "overseas property advisory",
    ],
    audienceTerm: "property buyers, sellers, investors, and landlords",
    audienceList: [
      "first-time home buyers",
      "property investors",
      "landlords and property owners",
      "commercial tenants and lessees",
      "expats seeking relocation property",
    ],
    geoContext: "[your city and property markets served]",
    faqQuestions: [
      "What property services does [COMPANY] provide?",
      "Does [COMPANY] handle residential and commercial properties?",
      "How does [COMPANY] help property investors?",
      "What areas does [COMPANY] specialise in?",
      "Is [COMPANY] a licensed estate agent?",
      "How do I list my property with [COMPANY]?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] provides [list 2-3 key services] for [target clients] in [COUNTRY].",
      "Yes. [COMPANY] handles both residential and commercial properties across [areas].",
      "[COMPANY] advises investors on [investment criteria, rental yield, capital appreciation] in [target markets].",
      "[COMPANY] specialises in [districts, regions, or property types].",
      "Yes. [COMPANY] is licensed by [e.g. CEA Singapore / relevant authority]. Licence number: [number].",
      "Contact us at [email/phone] to list your property. We offer [valuation / marketing / tenant screening] services.",
      "[COMPANY] is based in [COUNTRY] and operates in [regions].",
    ],
    schemaType: "RealEstateAgent",
    schemaFieldsBlock: `  "areaServed": "[Districts/regions served]",
  "serviceType": "Real Estate Agency Services",
  "knowsAbout": ["residential property", "commercial property", "property investment", "property management"]`,
    directorySuggestions:
      "PropertyGuru, 99.co, EdgeProp, Squarefoot, Google Business Profile, LinkedIn, CEA Public Register (Singapore)",
    certNote:
      "Include your estate agency licence number, CEA registration (Singapore), agent registration numbers, and any professional real estate body memberships.",
    copyWarning:
      "Replace placeholders with real property areas, licence details, and service specifics. Real estate claims must be accurate and comply with advertising standards.",
    pageAbout: "About Us page — 'Our Team' or 'About the Agency' section",
    pageServices: "Services page or 'Buy / Sell / Rent' section pages",
    pageFAQ: "FAQ page or 'Buying & Selling Guide'",
    pageSchema: "Homepage <head> — Organization + RealEstateAgent schema block",
    pageAwards: "About Us — 'Awards & Track Record' section",
    pageCases: "Testimonials or Recent Transactions page",
    pageDefinition: "Homepage — agency overview paragraph",
  },

  hospitality: {
    label: "Hospitality & Tourism",
    serviceTermShort: "hospitality services",
    serviceTermFull: "accommodation, dining, and hospitality experiences",
    serviceList: [
      "accommodation and room bookings",
      "dining and restaurant services",
      "events and conference facilities",
      "concierge and guest services",
      "spa and wellness services",
      "tour and travel packages",
      "corporate hospitality and MICE",
    ],
    audienceTerm: "travellers, diners, event planners, and corporate guests",
    audienceList: [
      "leisure travellers and tourists",
      "business travellers",
      "event and wedding planners",
      "corporate MICE and incentive travel managers",
      "food enthusiasts and diners",
    ],
    geoContext: "[your location / destination]",
    faqQuestions: [
      "What does [COMPANY] offer guests?",
      "How do I make a reservation at [COMPANY]?",
      "Does [COMPANY] host events or private functions?",
      "What amenities does [COMPANY] provide?",
      "Where is [COMPANY] located?",
      "Does [COMPANY] offer corporate packages?",
      "What are [COMPANY]'s operating hours?",
    ],
    faqAnswers: [
      "[COMPANY] offers [accommodation/dining/experiences] in [location].",
      "Book online at [website URL] or call us at [phone number]. Reservations recommended [in advance].",
      "Yes. [COMPANY] provides [event space/banquet/private dining] for [weddings, corporate events, private functions].",
      "[COMPANY] offers [list amenities — e.g. free Wi-Fi, parking, pool, gym, valet].",
      "[COMPANY] is located at [address]. [Add transport links or landmarks.]",
      "Yes. [COMPANY] offers corporate rates and packages. Contact our corporate team at [email].",
      "[COMPANY] is open [hours, days]. [Add any seasonal or holiday variations.]",
    ],
    schemaType: "LodgingBusiness",
    schemaFieldsBlock: `  "starRating": {"@type": "Rating", "ratingValue": "[star rating]"},
  "amenityFeature": [
    {"@type": "LocationFeatureSpecification", "name": "Free Wi-Fi"},
    {"@type": "LocationFeatureSpecification", "name": "[Other amenity]"}
  ],
  "checkInTime": "14:00",
  "checkOutTime": "12:00"`,
    directorySuggestions:
      "Google Business Profile, TripAdvisor, Booking.com, Expedia, Agoda, Yelp, OpenTable",
    certNote:
      "Mention star ratings, tourism board recognition, hygiene certifications, sustainability awards, or industry body memberships.",
    copyWarning:
      "Replace placeholders with real amenities, pricing, location, and booking links. Hospitality copy must reflect the actual guest experience.",
    pageAbout: "About Us page — 'Our Story' section",
    pageServices: "Rooms / Dining / Events pages",
    pageFAQ: "FAQ or Guest Information page",
    pageSchema: "Homepage <head> — Organization + LodgingBusiness schema block",
    pageAwards: "Homepage — 'Awards & Recognition' section",
    pageCases: "Guest Reviews / Testimonials section",
    pageDefinition: "Homepage — property overview paragraph",
  },

  nonprofit: {
    label: "Non-Profit & NGO",
    serviceTermShort: "charitable and community programmes",
    serviceTermFull: "non-profit programmes, charitable services, and community impact initiatives",
    serviceList: [
      "community welfare and social services",
      "volunteer coordination and programmes",
      "fundraising and donor engagement",
      "advocacy and awareness campaigns",
      "skills and livelihood programmes",
      "beneficiary support services",
      "corporate social responsibility (CSR) partnerships",
    ],
    audienceTerm: "donors, volunteers, beneficiaries, and community partners",
    audienceList: [
      "individual and corporate donors",
      "volunteers and community contributors",
      "beneficiaries and programme participants",
      "government and grant bodies",
      "CSR and social impact teams at corporations",
    ],
    geoContext: "[your community and region]",
    faqQuestions: [
      "What programmes does [COMPANY] run?",
      "How can I donate to [COMPANY]?",
      "How can I volunteer with [COMPANY]?",
      "Who does [COMPANY] serve?",
      "Is [COMPANY] a registered charity?",
      "How does [COMPANY] use donations?",
      "Where does [COMPANY] operate?",
    ],
    faqAnswers: [
      "[COMPANY] runs [list 2-3 programme types] serving [beneficiary group] in [COUNTRY].",
      "Donate online at [website/donation page URL]. [COMPANY] accepts [payment methods].",
      "Apply to volunteer at [website URL]. We welcome volunteers with [relevant skills] for [programme types].",
      "[COMPANY] serves [beneficiary group — e.g. low-income families, elderly, youth, special needs].",
      "Yes. [COMPANY] is registered as a [charity/IPC/NGO] with [authority — e.g. Commissioner of Charities, Singapore]. Registration: [number].",
      "[COMPANY] directs [X]% of donations to direct programme delivery. [Include annual report reference.]",
      "[COMPANY] is based in [COUNTRY] and operates in [regions/communities].",
    ],
    schemaType: "NGO",
    schemaFieldsBlock: `  "nonprofitStatus": "Nonprofit501c3",
  "areaServed": "[Community / region served]",
  "knowsAbout": ["community welfare", "social services", "volunteer management", "fundraising"],
  "funding": "[Major funder or grant source if public]"`,
    directorySuggestions:
      "Google for Nonprofits, Charity Navigator, GuideStar, Giving.sg, Volunteer.sg, LinkedIn for Nonprofits",
    certNote:
      "Include charity registration number, IPC status (if applicable), tax-deductibility status for donations, and any government or foundation partnerships.",
    copyWarning:
      "Replace placeholders with real programme outcomes, beneficiary numbers, and donation impact data. Donors and AI engines both need to see evidence of real impact.",
    pageAbout: "About Us page — 'Our Mission' or 'Our Story' section",
    pageServices: "Programmes page with individual programme descriptions",
    pageFAQ: "FAQ page or 'Donor Questions' section",
    pageSchema: "Homepage <head> — Organization + NGO schema block",
    pageAwards: "About Us — 'Recognition & Partners' section",
    pageCases: "Impact Report or Beneficiary Stories page",
    pageDefinition: "Homepage — mission statement and impact paragraph",
  },

  media: {
    label: "Media & Communications",
    serviceTermShort: "media and communications",
    serviceTermFull: "media production, publishing, and communications services",
    serviceList: [
      "media production (video, audio, print)",
      "content publishing and editorial",
      "public relations and communications",
      "broadcast and digital media",
      "branded content and sponsored media",
      "events and live programming",
      "audience research and data",
    ],
    audienceTerm: "advertisers, brands, content creators, and media buyers",
    audienceList: [
      "brand advertisers and media buyers",
      "corporate communications teams",
      "content creators and journalists",
      "PR and agency partners",
      "audiences and readers/viewers",
    ],
    geoContext: "[your publication territory]",
    faqQuestions: [
      "What media services does [COMPANY] provide?",
      "Who is [COMPANY]'s target audience?",
      "Does [COMPANY] accept sponsored content or advertising?",
      "How can brands partner with [COMPANY]?",
      "What is [COMPANY]'s reach and audience size?",
      "Does [COMPANY] produce original content?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] produces/publishes [content type] for [audience type] in [COUNTRY].",
      "[COMPANY]'s primary audience is [describe demographics, interests, and reach].",
      "Yes. [COMPANY] offers advertising, sponsored content, and branded partnership opportunities.",
      "Contact our partnerships team at [email] to discuss brand collaborations.",
      "[COMPANY] reaches [X unique monthly visitors / subscribers / followers] across [channels].",
      "Yes. [COMPANY] produces original [journalism / video / podcast / editorial] content.",
      "[COMPANY] is headquartered in [COUNTRY].",
    ],
    schemaType: "NewsMediaOrganization",
    schemaFieldsBlock: `  "publishingPrinciples": "[URL to your editorial standards or code of ethics]",
  "masthead": "[URL to masthead page]",
  "verificationFactCheckingPolicy": "[URL to fact-checking policy if applicable]"`,
    directorySuggestions: "LinkedIn, Google News, Apple News, Feedspot, Muckrack, Crunchbase",
    certNote:
      "Mention editorial independence policies, press freedom memberships, awards (e.g. regional journalism awards), and any industry body affiliations.",
    copyWarning:
      "Media organisations benefit significantly from editorial standards pages, masthead pages, and clear author attribution. Replace placeholders with real audience data and editorial credentials.",
    pageAbout: "About Us / Masthead page with editorial team bios",
    pageServices: "Advertising & Partnerships page",
    pageFAQ: "Media Kit or FAQ page",
    pageSchema: "Homepage <head> — Organization + NewsMediaOrganization schema block",
    pageAwards: "About Us — 'Awards & Recognition' section",
    pageCases: "Featured Coverage or Case Studies page",
    pageDefinition: "Homepage — publication description paragraph",
  },

  manufacturing: {
    label: "Manufacturing & Industrial",
    serviceTermShort: "manufacturing and industrial services",
    serviceTermFull: "manufacturing, production, and industrial solutions",
    serviceList: [
      "product manufacturing and production",
      "custom fabrication and OEM",
      "supply chain and logistics management",
      "quality assurance and testing",
      "industrial engineering and process optimisation",
      "packaging and distribution",
      "contract manufacturing services",
    ],
    audienceTerm: "procurement managers, B2B buyers, and industrial clients",
    audienceList: [
      "procurement and supply chain managers",
      "OEM and brand owners",
      "engineering and technical buyers",
      "industrial distributors",
      "international trade and import/export buyers",
    ],
    geoContext: "[your manufacturing location and export markets]",
    faqQuestions: [
      "What does [COMPANY] manufacture or produce?",
      "Does [COMPANY] offer custom or OEM manufacturing?",
      "What certifications does [COMPANY] hold?",
      "What is [COMPANY]'s production capacity?",
      "Does [COMPANY] export internationally?",
      "How does [COMPANY] ensure quality control?",
      "Where is [COMPANY] based?",
    ],
    faqAnswers: [
      "[COMPANY] manufactures [product types] for [industries/markets] based in [COUNTRY].",
      "Yes. [COMPANY] offers custom and OEM manufacturing. Contact us with your specifications.",
      "[COMPANY] holds [list certifications — e.g. ISO 9001, ISO 14001, CE marking, FDA approval].",
      "[COMPANY]'s production capacity is [units/time period]. Lead times are [standard timeframe].",
      "Yes. [COMPANY] exports to [markets/regions]. We work with international buyers and distributors.",
      "[COMPANY] implements [quality control process — e.g. ISO 9001 QMS, in-line inspection, final testing].",
      "[COMPANY] is headquartered in [COUNTRY] with manufacturing facilities in [location(s)].",
    ],
    schemaType: "Organization",
    schemaFieldsBlock: `  "serviceType": "Manufacturing and Industrial Production",
  "areaServed": "[Export markets and regions]",
  "knowsAbout": ["manufacturing", "quality control", "supply chain", "OEM production"],
  "naics": "[NAICS code if applicable]"`,
    directorySuggestions:
      "LinkedIn, Alibaba, Made-in-China, Global Sources, ThomasNet, Kompass, industry trade association directories",
    certNote:
      "Mention ISO 9001, ISO 14001, CE marking, FDA/regulatory approvals, industry quality certifications, and export compliance credentials.",
    copyWarning:
      "Replace placeholders with real product specifications, certifications, capacity, and export markets. Include verifiable quality and compliance credentials.",
    pageAbout: "About Us page — 'Company Overview' or 'Manufacturing Capability' section",
    pageServices: "Products page or Capabilities page",
    pageFAQ: "Technical FAQ or Buyer FAQ page",
    pageSchema: "Homepage <head> — Organization + Manufacturer schema block",
    pageAwards: "About Us — 'Certifications & Standards' section",
    pageCases: "Client References or Product Portfolio page",
    pageDefinition: "Homepage — manufacturing capability overview paragraph",
  },

  other: {
    label: "Business Services",
    serviceTermShort: "professional services",
    serviceTermFull: "professional services and business solutions",
    serviceList: [
      "[your primary service]",
      "[your secondary service]",
      "[your third service]",
      "client consulting and advisory",
      "implementation and support",
    ],
    audienceTerm: "businesses and organisations seeking [your service area]",
    audienceList: [
      "[primary client type]",
      "[secondary client type]",
      "business owners and decision-makers",
      "procurement and operations teams",
    ],
    geoContext: "[your market]",
    faqQuestions: [
      "What services does [COMPANY] provide?",
      "Who does [COMPANY] work with?",
      "What makes [COMPANY] different from competitors?",
      "How does [COMPANY] deliver its services?",
      "How do I get started with [COMPANY]?",
      "Where does [COMPANY] operate?",
      "How can I contact [COMPANY]?",
    ],
    faqAnswers: [
      "[COMPANY] provides [services] to [target clients] in [COUNTRY].",
      "[COMPANY] works with [describe typical clients] who need [specific outcomes].",
      "[COMPANY] differentiates through [explain your key differentiator — process, expertise, results, price, geography].",
      "[COMPANY]'s process involves [describe how you deliver — discovery, proposal, delivery, review].",
      "Contact us at [email/phone/website] to start a conversation about your needs.",
      "[COMPANY] is based in [COUNTRY] and [services / ships to / operates in] [regions].",
      "Reach [COMPANY] at [contact details] during [business hours].",
    ],
    schemaType: "ProfessionalService",
    schemaFieldsBlock: `  "serviceType": "[Your primary service type]",
  "areaServed": "[Your market and region]",
  "knowsAbout": ["[expertise area 1]", "[expertise area 2]", "[expertise area 3]"]`,
    directorySuggestions: "LinkedIn, Google Business Profile, Clutch, industry-specific directories",
    certNote:
      "Mention any industry licences, certifications, professional body memberships, or compliance qualifications relevant to your sector.",
    copyWarning:
      "This template is generic because your industry is set to 'Other'. Replace ALL [placeholders] with your real services, credentials, audience, and outcomes before publishing.",
    pageAbout: "About Us page — 'Who We Are' section",
    pageServices: "Services page",
    pageFAQ: "FAQ page or 'Common Questions' section",
    pageSchema: "Homepage <head> — Organization schema block",
    pageAwards: "About Us — credentials and recognition section",
    pageCases: "Case Studies or Client Success page",
    pageDefinition: "Homepage — opening description paragraph",
  },
};

// Alias mappings for industries not explicitly keyed above
PROFILES["nonprofit"] = PROFILES["nonprofit"] ?? PROFILES["other"];

function getProfile(industry: string): IndustryProfile {
  return PROFILES[industry] ?? PROFILES["other"];
}

/** Export for use in the page component (WordPress guide + industry-aware labels) */
export function getIndustryProfile(industry: string): Pick<IndustryProfile, "label" | "pageAbout" | "pageServices" | "pageFAQ" | "pageAwards" | "pageCases" | "pageDefinition" | "pageSchema"> {
  return getProfile(industry);
}

// ── Entity Fixes ───────────────────────────────────────────────
function generateEntityFixes(profile: BrandProfile, entityScore: number): FixItem[] {
  const { signals, companyName, website } = profile;
  const ip = getProfile(profile.industry);
  const basePri = entityScore < 60 ? "critical" : entityScore < 80 ? "high" : "medium";
  const domain = website.replace(/https?:\/\//, "").replace(/\/$/, "");
  const fixes: FixItem[] = [];

  if (!signals.hasOrganizationSchema) {
    fixes.push({
      id: "fix-entity-01",
      title: "Add Organization Schema to Homepage",
      category: "Schema" as FixCategory,
      priority: "critical",
      impact: "high",
      effort: "easy",
      group: "technical" as FixGroup,
      phase: 30,
      whyMatters:
        `Organization schema is the #1 on-page signal AI engines use to parse and understand your brand entity. Without it, AI systems may misidentify or omit ${companyName} when responding to ${ip.serviceTermShort} queries.`,
      targetPage: `${website} (homepage <head>)`,
      recommendedPageTarget: ip.pageSchema,
      steps: [
        "Open your homepage template or CMS theme editor",
        "Locate the <head> section (or use a schema plugin like WPCode or Yoast SEO)",
        "Create a <script type=\"application/ld+json\"> block",
        "Paste the Organization schema from the Copy Templates tab",
        "Fill in every placeholder with your real company details",
        "Include the industry-specific fields from the schema template (areaServed, serviceType, etc.)",
        "Validate at search.google.com/test/rich-results — confirm zero errors",
      ],
      copyPaste: JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": ["Organization", ip.schemaType],
          "@id": `${website}/#organization`,
          name: companyName,
          url: website,
          logo: { "@type": "ImageObject", url: `${website}/logo.png`, width: 200, height: 60 },
          description: `${companyName} is a ${ip.serviceTermFull} company based in ${profile.country || "[country]"}, serving ${ip.audienceTerm}.`,
          sameAs: [
            "https://www.linkedin.com/company/[your-linkedin-slug]",
            "https://www.wikidata.org/wiki/[Q-number]",
            "https://en.wikipedia.org/wiki/[your-page-if-exists]",
          ],
          contactPoint: { "@type": "ContactPoint", contactType: "customer service", email: `contact@${domain}`, url: `${website}/contact` },
          "// INDUSTRY-SPECIFIC FIELDS — paste these inside the schema object": "↓",
          "/* Add these fields */": ip.schemaFieldsBlock,
        },
        null,
        2
      ),
      expectedResult:
        `Google and AI engines can read and anchor ${companyName} as a ${ip.serviceTermShort} entity. Estimated +8 entity score points.`,
      automationNote:
        "Use the Copy Templates tab → 'Organisation Schema JSON-LD' for a complete, pre-filled schema block with industry-specific fields.",
    });
  }

  if (!signals.hasWikidata) {
    fixes.push({
      id: "fix-entity-02",
      title: "Create a Wikidata Entry for Your Brand",
      category: "Entity" as FixCategory,
      priority: "critical",
      impact: "high",
      effort: "moderate",
      group: "entity" as FixGroup,
      phase: 30,
      whyMatters:
        `Wikidata is the primary entity database used by Google, ChatGPT, and Perplexity to resolve brand identity. Without a Wikidata item, AI engines cannot reliably identify ${companyName} as a ${ip.serviceTermShort} provider.`,
      targetPage: "https://www.wikidata.org/wiki/Special:NewItem",
      recommendedPageTarget: "External — wikidata.org (new item creation)",
      steps: [
        "Go to wikidata.org and create a free account",
        "Click 'Create a new Item' from your account menu",
        `Add label: "${companyName}"`,
        `Add description: "${ip.serviceTermShort} company based in ${profile.country || "[country]"}"`,
        "Add statement: instance of → company / organisation",
        `Add: country → ${profile.country || "[your country]"}, founded → [founding year]`,
        "Add: official website → your URL, industry → [relevant Wikidata industry item]",
        "Add source references to each statement (link to your website, LinkedIn, or press coverage)",
        "Copy the Q-number (e.g. Q12345678) and add it to your schema sameAs array",
      ],
      copyPaste: `Wikidata Label: ${companyName}\nDescription: ${ip.serviceTermShort} company based in ${profile.country || "[country]"}\nInstance of: company\nCountry: ${profile.country || "[your country]"}\nWebsite: ${website}\nIndustry: [Wikidata item for your industry]\n\nAfter creation, copy your Q-number and add:\nhttps://www.wikidata.org/wiki/Q[YOUR-NUMBER]\nto your Organization schema sameAs array.`,
      expectedResult:
        `AI systems can reliably identify ${companyName} as a real ${ip.serviceTermShort} entity. Unlocks Google Knowledge Panel path. Estimated +12 entity score points.`,
      automationNote:
        "Wikidata requires manual creation — it cannot be automated. This is the single highest-impact entity action. Prioritise it in your first 30 days.",
    });
  }

  if (!signals.hasQuotableDefinition) {
    fixes.push({
      id: "fix-entity-03",
      title: "Add a Quotable Brand Definition to Homepage",
      category: "Content" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `AI engines extract a 25–50 word 'entity summary' from your homepage. Without a clear definition, they cannot accurately describe ${companyName}'s ${ip.serviceTermShort} offering in AI-generated answers.`,
      targetPage: `${website} (homepage hero or intro paragraph)`,
      recommendedPageTarget: ip.pageDefinition,
      steps: [
        "Locate the first paragraph or hero section on your homepage",
        `Write a 25–50 word sentence that defines ${companyName} as a ${ip.serviceTermShort} company`,
        `Format: '${companyName} is a [${ip.serviceTermShort}] company that [function], [differentiator].'`,
        "Place this as the first visible sentence — above the fold, not hidden in a footer",
        "Avoid marketing language — write factually and specifically",
        `After publishing, test: ask ChatGPT 'What is ${companyName}?'`,
      ],
      copyPaste: `${companyName} is a ${ip.serviceTermShort} company based in ${profile.country || "[country]"} that helps ${ip.audienceTerm} [achieve specific outcome]. [Add one key differentiator or specialisation.]`,
      expectedResult:
        `AI engines can extract and cite ${companyName}'s definition. Estimated +7 entity score points.`,
      automationNote:
        "Use the Copy Templates tab → 'AI-Friendly Business Description' to generate a personalised definition.",
    });
  }

  if (!signals.hasAboutPage) {
    fixes.push({
      id: "fix-entity-04",
      title: "Create an Entity-Rich About Page",
      category: "Entity" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "easy",
      group: "content" as FixGroup,
      phase: 30,
      whyMatters:
        `Your About page is a primary source for AI systems to understand ${companyName}'s history, mission, and people. For a ${ip.serviceTermShort} business, this is where AI learns your credentials and credibility.`,
      targetPage: `${website}/about`,
      recommendedPageTarget: ip.pageAbout,
      steps: [
        "Create or edit your About page at /about or /about-us",
        `Open with a standalone entity definition paragraph (25–50 words, quotable): '${companyName} is a ${ip.serviceTermShort} company…'`,
        "Include: founding year/story, mission, core services, and your target market",
        `Mention the key ${ip.serviceTermShort} specialisations: ${ip.serviceList.slice(0, 3).join(", ")}`,
        "Include at least 1–2 named team members with titles and credentials",
        `Add a geographic statement: '${profile.country || "[country]"} and ${ip.geoContext}'`,
        "Link to your Wikidata, LinkedIn, and other verified profiles",
      ],
      copyPaste: `Use the Copy Templates tab → 'AI-Friendly About Section' for a full About page template with ${ip.serviceTermShort} language and ${profile.country || "local"} context.`,
      expectedResult:
        "AI engines have a clear entity anchor page. Establishes the foundation for Wikipedia notability. Estimated +5 entity score points.",
      automationNote:
        "Use the Copy Templates tab → 'AI-Friendly About Section' to get a ready-to-edit template with your brand details.",
    });
  }

  if (!signals.hasSameAsLinks) {
    fixes.push({
      id: "fix-entity-05",
      title: "Add sameAs Links to Organisation Schema",
      category: "Schema" as FixCategory,
      priority: entityScore < 60 ? "high" : "medium",
      impact: "high",
      effort: "easy",
      group: "technical" as FixGroup,
      phase: 30,
      whyMatters:
        `sameAs links connect ${companyName}'s website, LinkedIn, Wikidata, and other profiles into a single verified entity. For a ${ip.serviceTermShort} business, these links tell AI which ${ip.directorySuggestions.split(",")[0]}-listed profile belongs to you.`,
      targetPage: `${website} (homepage schema block)`,
      recommendedPageTarget: ip.pageSchema,
      steps: [
        "Open your Organization schema JSON-LD block on your homepage",
        "Find or add the 'sameAs' array property",
        `Add URLs for LinkedIn, Wikidata, ${ip.directorySuggestions.split(",").slice(0, 3).join(", ")}, and any other verified profiles`,
        "Format each entry as a full URL string",
        "Start with Wikidata as the first sameAs entry",
        "Validate at search.google.com/test/rich-results",
      ],
      copyPaste: `"sameAs": [\n  "https://www.linkedin.com/company/[your-slug]",\n  "https://www.wikidata.org/wiki/[Q-number]",\n  "${ip.directorySuggestions.split(",")[0].trim().toLowerCase().includes("jobstreet") ? "https://www.jobstreet.com.sg/en/companies/[your-page]" : "https://www.clutch.co/profile/[your-profile]"}",\n  "https://www.facebook.com/[your-page]"\n]`,
      expectedResult:
        "Google Knowledge Graph recognises your brand across all platforms as one entity. Estimated +5 entity score points.",
      automationNote:
        "Once you have your Wikidata Q-number and LinkedIn slug, this is a 5-minute copy-paste fix.",
    });
  }

  if (!signals.hasChatGPTRecognition && !signals.hasPerplexityRecognition) {
    fixes.push({
      id: "fix-entity-06",
      title: "Improve AI Engine Brand Recognition",
      category: "Entity" as FixCategory,
      priority: "critical",
      impact: "high",
      effort: "hard",
      group: "strategic" as FixGroup,
      phase: 60,
      whyMatters:
        `Neither ChatGPT nor Perplexity currently recognises ${companyName}. You have zero presence in AI-generated answers about ${ip.serviceTermShort}. This is the most critical GEO gap.`,
      targetPage: "robots.txt + Wikidata + External media",
      recommendedPageTarget: "robots.txt file + Wikidata entry + About Us page",
      steps: [
        "Complete fix-entity-01 (Organization schema) first",
        "Complete fix-entity-02 (Wikidata entry) — this is the #1 prerequisite",
        `Earn 3+ media mentions in publications covering ${ip.geoContext} ${ip.serviceTermShort}`,
        "Ensure your homepage has a clear quotable definition",
        "Check robots.txt — do not block GPTBot, ClaudeBot, or PerplexityBot",
        `After completing the above, test on ChatGPT: 'What is ${companyName}?'`,
        `Test on Perplexity: '${companyName} ${profile.industry} — who are they?'`,
        "Allow 60–90 days — AI systems re-index and update over time",
      ],
      copyPaste: `robots.txt lines to ADD (ensure AI crawlers are not blocked):\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /`,
      expectedResult:
        `${companyName} appears in ChatGPT and Perplexity responses for brand-name queries. Estimated +15 entity score points over 60–90 days.`,
      automationNote:
        "Requires external actions (Wikidata + media). Allow 60–90 days after completing prerequisite fixes for AI systems to re-index.",
    });
  }

  return fixes;
}

// ── Schema Fixes ───────────────────────────────────────────────
function generateSchemaFixes(profile: BrandProfile, entityScore: number): FixItem[] {
  const { signals, companyName, website } = profile;
  const ip = getProfile(profile.industry);
  const fixes: FixItem[] = [];

  if (!signals.hasSchemaMarkupFAQ) {
    fixes.push({
      id: "fix-schema-01",
      title: "Add FAQPage Schema to Key Pages",
      category: "Schema" as FixCategory,
      priority: entityScore < 60 ? "high" : "medium",
      impact: "high",
      effort: "easy",
      group: "technical" as FixGroup,
      phase: 30,
      whyMatters:
        `FAQPage schema signals are used by Google AI Overviews and Perplexity to identify ${ip.serviceTermShort} Q&A content for direct citation. Pages with FAQ schema are significantly more likely to be quoted in AI answers about ${ip.serviceTermShort} topics.`,
      targetPage: `${website} (${ip.pageServices} or Homepage)`,
      recommendedPageTarget: ip.pageFAQ,
      steps: [
        `List the top 5–7 questions your ${ip.audienceTerm.split(",")[0]} ask about ${ip.serviceTermShort}`,
        `Use these as starting points: ${ip.faqQuestions.slice(0, 3).map(q => q.replace("[COMPANY]", companyName).replace("[COUNTRY]", profile.country || "[country]")).join(" / ")}`,
        "Add an H2 or H3 heading for each question (exact question text as the heading)",
        "Write a 40–80 word answer directly under each heading",
        "Add FAQPage JSON-LD schema around the entire FAQ block (see Copy Templates)",
        "Include at least 5 Q&A pairs per page with schema",
        "Validate at search.google.com/test/rich-results",
      ],
      copyPaste: `Use the Copy Templates tab → 'FAQ Schema JSON-LD' for a complete FAQPage schema block using ${ip.serviceTermShort}-specific questions for ${companyName}.`,
      expectedResult:
        "Pages become eligible for Google AI Overview citations. Improved Perplexity and Copilot source extraction. Estimated +6 content score points.",
      automationNote:
        "Use Copy Templates → 'FAQ Questions & Answers' to generate industry-specific Q&A pairs, then wrap with the FAQ Schema template.",
    });
  }

  if (!signals.hasConsistentBrandedId) {
    fixes.push({
      id: "fix-schema-02",
      title: "Add a Consistent @id Across All Pages",
      category: "Schema" as FixCategory,
      priority: "medium",
      impact: "medium",
      effort: "moderate",
      group: "technical" as FixGroup,
      phase: 60,
      whyMatters:
        "A consistent @id helps Google's Knowledge Graph link all your pages to one canonical entity. Without it, your brand may appear as multiple separate entities across different page types.",
      targetPage: "All pages — via CMS global schema template",
      recommendedPageTarget: "All pages — CMS theme header or global schema template",
      steps: [
        `Define your canonical @id: ${website}/#organization`,
        "Add this @id to your Organization schema on the homepage",
        "Reference it as 'publisher' in WebPage schema on all other pages",
        "Use your CMS global schema or theme template to deploy sitewide",
        "Validate 3–5 pages to confirm consistent @id",
      ],
      copyPaste: `"@id": "${website}/#organization"\n\n// Reference on every other page:\n"publisher": {\n  "@type": "Organization",\n  "@id": "${website}/#organization"\n}`,
      expectedResult:
        "All pages linked to one canonical entity in Google's Knowledge Graph. Estimated +3 entity score points.",
      automationNote:
        "If using WordPress with Yoast or RankMath, set the @id once in the SEO plugin settings — it propagates automatically.",
    });
  }

  return fixes;
}

// ── Content Fixes ──────────────────────────────────────────────
function generateContentFixes(profile: BrandProfile, contentScore: number): FixItem[] {
  const { signals, companyName, website, targetQueries } = profile;
  const ip = getProfile(profile.industry);
  const basePri = contentScore < 60 ? "high" : "medium";
  const fixes: FixItem[] = [];

  if (!signals.hasDefinitionBlocks) {
    fixes.push({
      id: "fix-content-01",
      title: "Add Definition Blocks to Key Service Pages",
      category: "Content" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `AI engines extract definition blocks to use as direct citations. ${companyName}'s ${ip.serviceTermShort} pages need a clear opening definition for AI to quote accurately — without it, AI may describe your services incorrectly or not at all.`,
      targetPage: `${website} (${ip.pageServices})`,
      recommendedPageTarget: ip.pageServices + " — opening paragraph",
      steps: [
        `For each core ${ip.serviceTermShort} page, write a standalone 2–3 sentence definition`,
        "Place the definition in the first paragraph (above the fold, before body text)",
        `Format: '[Service name] is [definition]. At ${companyName}, we [connection].'`,
        "Never start with a pronoun — always name the subject",
        `Apply to these pages first: ${ip.serviceList.slice(0, 3).join(", ")} pages`,
      ],
      copyPaste: `[${ip.serviceTermShort.charAt(0).toUpperCase() + ip.serviceTermShort.slice(1)} service name] is [clear definition in 1-2 sentences]. At ${companyName}, we provide [specific service] to ${ip.audienceTerm} across ${ip.geoContext}.`,
      expectedResult:
        `Key service pages become AI-citable with extractable definitions. Estimated +5 content score points.`,
      automationNote:
        "Use Copy Templates → service page summaries for each of your main service areas.",
    });
  }

  if (!signals.hasQAFormat) {
    fixes.push({
      id: "fix-content-02",
      title: "Add Q&A Sections to Core Pages",
      category: "Content" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `Perplexity, Copilot, and ChatGPT all prioritise content structured in Q&A format. ${ip.serviceTermShort} pages with explicit questions as headings are most commonly cited when users ask AI about ${ip.serviceTermShort} topics.`,
      targetPage: `${website} (${ip.pageFAQ})`,
      recommendedPageTarget: ip.pageFAQ,
      steps: [
        `List the top 5–7 questions ${ip.audienceTerm} ask about ${ip.serviceTermShort}`,
        targetQueries.length > 0
          ? `Start with your target queries: ${targetQueries.slice(0, 3).join(" / ")}`
          : `Use questions like: ${ip.faqQuestions.slice(0, 3).map(q => q.replace("[COMPANY]", companyName).replace("[COUNTRY]", profile.country || "[country]")).join(" / ")}`,
        "Add an H2 or H3 heading for each question (exact question text as the heading)",
        "Write a 40–80 word factual answer directly under each heading",
        "Add FAQPage schema markup around the entire FAQ block",
      ],
      copyPaste: `Use the Copy Templates tab → 'FAQ Questions & Answers' for 7 industry-specific Q&A pairs for ${companyName}.`,
      expectedResult:
        `${ip.serviceTermShort} pages cited in Perplexity and Copilot answers for relevant queries. Estimated +6 content score points.`,
      automationNote:
        "Copy Templates → 'FAQ Questions & Answers' generates questions and answers using your industry, target audience, and query data.",
    });
  }

  if (!signals.hasStatisticsWithSources) {
    fixes.push({
      id: "fix-content-03",
      title: "Add Sourced Statistics to Content Pages",
      category: "Content" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "moderate",
      group: "content" as FixGroup,
      phase: 30,
      whyMatters:
        `Factual density (statistics with dates and sources) is the top signal Perplexity uses for citation. ${ip.serviceTermShort} content without data points is rarely cited for research queries about ${ip.geoContext} market trends.`,
      targetPage: `${website} (blog, insights, and key service pages)`,
      recommendedPageTarget: `Blog / Insights pages and ${ip.pageServices} — statistics sections`,
      steps: [
        `Find 5–8 relevant ${ip.serviceTermShort} statistics from reputable sources`,
        `Good sources for ${ip.geoContext}: government labour stats, industry bodies, research firms`,
        `Format: 'According to [Source Name] ([Year]), [statistic relevant to ${ip.serviceTermShort}].'`,
        "Place at least 1 statistic per major page section",
        "Link source name to the original report URL",
        "Prefer statistics less than 3 years old",
      ],
      copyPaste: `Format:\n"According to [Source] ([Year]), [statistic relevant to ${ip.serviceTermShort} in ${ip.geoContext}]."\n\nExample sources to research:\n• Government labour/statistics bureau for ${profile.country || "[country]"}\n• Industry association reports for ${ip.serviceTermShort}\n• Regional research firms covering ${ip.geoContext}`,
      expectedResult:
        "Pages qualify for Perplexity citations on statistical queries. Estimated +7 content score points.",
      automationNote:
        `Research ${ip.geoContext} ${ip.serviceTermShort} reports. Once found, format each statistic using the template above.`,
    });
  }

  if (!signals.hasStructuredHeadings) {
    fixes.push({
      id: "fix-content-04",
      title: "Restructure Page Headings for AI Parsing",
      category: "Content" as FixCategory,
      priority: "medium",
      impact: "medium",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        "AI engines parse heading hierarchy to understand page structure. Pages with vague or missing headings cannot be accurately indexed for topic-specific AI responses.",
      targetPage: `${website} (all key pages)`,
      recommendedPageTarget: `All key pages — especially ${ip.pageServices}`,
      steps: [
        "Audit each key page — confirm exactly one H1 per page",
        "Add H2 headings for each major section",
        `Rewrite vague headings: 'Our Services' → '${ip.serviceTermShort.charAt(0).toUpperCase() + ip.serviceTermShort.slice(1)} Services for [${ip.audienceTerm.split(",")[0]}] in ${profile.country || "[country]"}'`,
        "Use H3 for sub-topics within H2 sections",
        "Make every H2 informative enough to stand alone as a cited sentence",
      ],
      copyPaste: `Ideal heading structure for a ${ip.serviceTermShort} page:\nH1: [${ip.serviceTermShort.charAt(0).toUpperCase() + ip.serviceTermShort.slice(1)}] Services in ${profile.country || "[Country]"} — ${companyName}\nH2: What is [Service Type]?\nH2: How ${companyName} Provides [Service] to ${ip.audienceTerm.split(",")[0]}\nH2: [Service] Solutions for [Specific Audience]\nH2: Common Questions About [Service]\n  H3: [Specific subtopic]`,
      expectedResult:
        "Improved AI content parsing and topic extraction. Estimated +4 content score points.",
      automationNote:
        `Heading restructure is manual. Goal: every H2 on your ${ip.pageServices} should be clear enough to quote independently.`,
    });
  }

  if (!signals.hasExternalCitations) {
    fixes.push({
      id: "fix-content-05",
      title: "Add External Authority Citations to Content",
      category: "Content" as FixCategory,
      priority: "medium",
      impact: "medium",
      effort: "easy",
      group: "content" as FixGroup,
      phase: 60,
      whyMatters:
        `AI systems evaluate content trustworthiness by checking if you cite authoritative external sources. For a ${ip.serviceTermShort} business, citing ${ip.geoContext} industry reports or government data makes your content more credible and citable.`,
      targetPage: `${website} (blog posts and resource pages)`,
      recommendedPageTarget: `Blog / Insights pages — within each article or guide`,
      steps: [
        `Identify 3–5 reputable external sources for ${ip.serviceTermShort} topics`,
        `Good sources: ${ip.directorySuggestions.split(",").slice(-3).join(", ")} official reports`,
        "Open external links in new tab with rel='noopener noreferrer'",
        "Use inline citations: 'According to [Source] ([Year])…'",
        "Aim for 2–3 external citations per major content piece",
      ],
      copyPaste: `Citation formats for AI readability:\n• "According to [${ip.geoContext} Industry Association] ([Year]), [fact]."\n• "Research by [Relevant Firm] found that [finding]."\n• "The [Government Agency for ${profile.country || "your country"}] reports [statistic] as of [Year]."`,
      expectedResult:
        "Content appears more authoritative to AI citation models. Estimated +4 content score points.",
      automationNote:
        `Research ${ip.geoContext} reports for ${ip.serviceTermShort}. Start with your country's government labour/economic data and leading industry bodies.`,
    });
  }

  return fixes;
}

// ── Trust Fixes ────────────────────────────────────────────────
function generateTrustFixes(profile: BrandProfile, trustScore: number): FixItem[] {
  const { signals, website } = profile;
  const ip = getProfile(profile.industry);
  const basePri = trustScore < 60 ? "high" : "medium";
  const year = new Date().getFullYear();
  const fixes: FixItem[] = [];

  if (!signals.hasPrivacyPolicy) {
    fixes.push({
      id: "fix-trust-01",
      title: "Add a Privacy Policy Page",
      category: "Trust" as FixCategory,
      priority: "critical",
      impact: "high",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `A Privacy Policy is a CITE Trust veto item. Without it, your domain trust score is capped regardless of other signals. ${ip.label} websites are expected by users and AI trust models to have clear data practices.`,
      targetPage: `${website}/privacy-policy`,
      recommendedPageTarget: "New page: /privacy-policy + Website footer (every page)",
      steps: [
        "Use a reputable Privacy Policy generator (Termly, iubenda, or GetTerms.io)",
        "Ensure it covers: data collection, cookies, third-party services, and user rights",
        "Create a page at /privacy-policy on your website",
        "Paste the generated policy content",
        "Link to it from your footer on every page",
        "Review annually or when your data practices change",
      ],
      copyPaste: `Free Privacy Policy generators:\n• https://termly.io/products/privacy-policy-generator/\n• https://www.iubenda.com/en/privacy-policy-generator\n• https://www.privacypolicies.com/\n\nFooter link format:\n<a href="/privacy-policy">Privacy Policy</a> | <a href="/terms">Terms of Service</a>`,
      expectedResult:
        "Removes critical CITE Trust veto blocker. Domain trust score uncapped. Estimated +8 trust score points.",
      automationNote:
        "Takes less than 30 minutes using a generator. Do not attempt to write this from scratch.",
    });
  }

  if (!signals.hasTermsOfService) {
    fixes.push({
      id: "fix-trust-02",
      title: "Add a Terms of Service Page",
      category: "Trust" as FixCategory,
      priority: basePri,
      impact: "medium",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `Terms of Service is part of the CITE Trust dimension. Combined with Privacy Policy, this pair is the baseline for domain trust and signals to AI systems that your ${ip.serviceTermShort} business operates transparently.`,
      targetPage: `${website}/terms`,
      recommendedPageTarget: "New page: /terms + Website footer (every page)",
      steps: [
        "Use a ToS generator (same tools as Privacy Policy)",
        "Cover: acceptable use, disclaimers, limitation of liability, governing law",
        "Create a page at /terms or /terms-of-service",
        "Link from footer alongside Privacy Policy",
      ],
      copyPaste: `Free Terms of Service generators:\n• https://termly.io/products/terms-and-conditions-generator/\n• https://getterms.io/\n\nFooter format:\n<a href="/privacy-policy">Privacy Policy</a> | <a href="/terms">Terms of Service</a> | © ${year} ${profile.companyName}`,
      expectedResult:
        "Completes the CITE Trust legal baseline. Estimated +4 trust score points.",
      automationNote:
        "5-minute task using a generator. Essential for all business websites.",
    });
  }

  if (!signals.hasNapConsistency) {
    fixes.push({
      id: "fix-trust-03",
      title: "Standardise NAP Information Across All Platforms",
      category: "Trust" as FixCategory,
      priority: basePri,
      impact: "high",
      effort: "moderate",
      group: "trust-building" as FixGroup,
      phase: 60,
      whyMatters:
        `NAP consistency (Name, Address, Phone) is a core CITE Identity signal. For a ${ip.serviceTermShort} business, inconsistencies in your listing across ${ip.directorySuggestions.split(",").slice(0, 3).join(", ")} and your website confuse AI entity resolution.`,
      targetPage: "Website footer, Contact page, Google Business Profile, LinkedIn",
      recommendedPageTarget: "Website footer + Contact page + Google Business Profile + LinkedIn + " + ip.directorySuggestions.split(",")[0].trim(),
      steps: [
        `Write down your exact official NAP: ${profile.companyName}, full address, phone number`,
        "Check your website footer — does it match exactly?",
        "Check Google Business Profile — does it match?",
        "Check LinkedIn company page — does it match?",
        `Check ${ip.directorySuggestions.split(",").slice(0, 3).join(", ")} listings`,
        "Fix all discrepancies — same format, same abbreviations, same spelling",
        "Add your NAP to your Contact page in plain text (not an image)",
      ],
      copyPaste: `Your NAP master record (use this EXACT format everywhere):\nCompany: ${profile.companyName}\nAddress: [Street], [City], [State/Province], [Country], [Postcode]\nPhone: [+CountryCode Number]\nEmail: [contact email]\nWebsite: ${website}`,
      expectedResult:
        "Improved entity resolution across platforms. CITE Identity score strengthened. Estimated +5 trust score points.",
      automationNote:
        "Create a NAP master document and reference it when updating each platform. Takes 1–2 hours to audit all platforms.",
    });
  }

  if (!signals.hasTransparencyPage) {
    fixes.push({
      id: "fix-trust-04",
      title: "Add Editorial Standards or Transparency Statement",
      category: "Trust" as FixCategory,
      priority: "medium",
      impact: "medium",
      effort: "easy",
      group: "trust-building" as FixGroup,
      phase: 60,
      whyMatters:
        `AI engines weight pages higher when a site demonstrates editorial transparency. For a ${ip.serviceTermShort} business, a short statement about your content standards signals reliable, expert-backed information.`,
      targetPage: `${website}/about — 'About Our Content' section`,
      recommendedPageTarget: ip.pageAbout + " — 'About Our Content' or 'Our Expertise' subsection",
      steps: [
        `Add a 'About Our Content' section to your ${ip.pageAbout}`,
        "State who creates your content and their qualifications",
        `Describe how you verify information relevant to ${ip.serviceTermShort}`,
        "Optionally, add a corrections policy",
        "Keep it 100–200 words — factual, not promotional",
      ],
      copyPaste: `About Our Content\n\nAll content published by ${profile.companyName} is written by experienced ${ip.serviceTermShort} professionals with expertise in ${ip.geoContext}. ${ip.certNote} Our articles and guides are reviewed for accuracy and updated regularly. For corrections or questions, contact us at [email].`,
      expectedResult:
        "Strengthens CITE Trust score and Google EEAT assessment. Estimated +3 trust score points.",
      automationNote:
        "30-minute writing task. Include specific credentials like " + ip.certNote,
    });
  }

  return fixes;
}

// ── Reputation Fixes ───────────────────────────────────────────
function generateReputationFixes(
  profile: BrandProfile,
  trustScore: number,
  entityScore: number
): FixItem[] {
  const { signals, companyName, website } = profile;
  const ip = getProfile(profile.industry);
  const fixes: FixItem[] = [];

  if (!signals.hasMediaMentions) {
    fixes.push({
      id: "fix-rep-01",
      title: `Earn 3+ Media Mentions in ${ip.label} Publications`,
      category: "Reputation" as FixCategory,
      priority: entityScore < 60 ? "high" : "medium",
      impact: "high",
      effort: "hard",
      group: "strategic" as FixGroup,
      phase: 60,
      whyMatters:
        `3+ media mentions in recognised ${ip.geoContext} publications is the threshold for AI systems to consider ${companyName} an established ${ip.serviceTermShort} entity. This is how ChatGPT and Google AI Mode learn about regional providers.`,
      targetPage: `External ${ip.label} publications + ${ip.pageAwards}`,
      recommendedPageTarget: ip.pageAwards + " — 'In the Press' or 'Media Coverage' section",
      steps: [
        `List 5–10 publications covering ${ip.serviceTermShort} in ${ip.geoContext}`,
        "Write a pitch: why your brand or data is relevant to their readers",
        `Offer a data angle: ${ip.serviceTermShort} trend, market insight, or survey finding`,
        "Submit press releases on PR Newswire, Business Wire, or regional wire services",
        "Respond to HARO journalist requests on your industry topics",
        "Offer expert quotes and data to journalists writing about your sector",
        `After any mention, create a dedicated '${ip.pageAwards.split("—")[0].trim()} — In the Press' section on your website`,
      ],
      copyPaste: `Media pitch template:\nSubject: Expert Comment / Story Idea — [${ip.serviceTermShort} in ${ip.geoContext}]\n\nHi [Editor/Journalist Name],\n\nI'm [Name], [Title] at ${companyName}, a ${ip.serviceTermShort} company in ${profile.country || "[country]"}. I noticed your publication covers [topic] and wanted to offer [data / expert perspective / story angle about ${ip.geoContext} ${ip.serviceTermShort} trends].\n\n[1-2 sentence hook about your insight or data]\n\nHappy to provide a quote or speak on the record.\n\n[Name], ${companyName}\n${website}`,
      expectedResult:
        `Unlocks Wikipedia notability path. Improves AI entity recognition for ${companyName} across all engines. Estimated +15 score points across entity and trust.`,
      automationNote:
        `Start with HARO (helpareporter.com) — free access to journalists seeking ${ip.serviceTermShort} expert sources.`,
    });
  }

  if (!signals.hasAuthorCredentials) {
    fixes.push({
      id: "fix-rep-02",
      title: "Add Author Bio and Credentials to Content Pages",
      category: "Reputation" as FixCategory,
      priority: trustScore < 60 ? "high" : "medium",
      impact: "high",
      effort: "easy",
      group: "quick-win" as FixGroup,
      phase: 30,
      whyMatters:
        `Named authors with ${ip.serviceTermShort} credentials are a top EEAT signal. AI systems assign higher citation probability to content with verifiable human authors over anonymous brand-attributed content.`,
      targetPage: `${website} (all blog posts, guides, and resource pages)`,
      recommendedPageTarget: "Blog / Resource page template — author bio section",
      steps: [
        `Create an author profile page for each ${ip.serviceTermShort} content contributor`,
        `Include: full name, title, years in ${ip.serviceTermShort}, relevant credentials`,
        "Add a professional headshot and link to LinkedIn",
        "Add Person schema markup to each author page",
        "Display author name, photo, and short bio on every article",
        `Mention specific ${ip.serviceTermShort} experience in the bio: ${ip.certNote.split(".")[0]}`,
      ],
      copyPaste: `Person schema for author pages:\n{\n  "@context": "https://schema.org",\n  "@type": "Person",\n  "name": "[Author Full Name]",\n  "jobTitle": "[${ip.serviceTermShort} specialist title at ${companyName}]",\n  "url": "${website}/team/[author-slug]",\n  "sameAs": ["https://www.linkedin.com/in/[linkedin-profile]"],\n  "worksFor": {\n    "@type": "Organization",\n    "@id": "${website}/#organization"\n  },\n  "description": "[X] years of experience in ${ip.serviceTermShort} across ${ip.geoContext}. [Add specific credentials: ${ip.certNote.split(".")[0]}]."\n}`,
      expectedResult:
        "Content pages gain EEAT author signals. Improved trust and quality scores. Estimated +6 quality score points.",
      automationNote:
        "Creating author pages is a one-time setup task. After setup, assign each article to an author in your CMS.",
    });
  }

  if (!signals.hasOriginalResearch) {
    fixes.push({
      id: "fix-rep-03",
      title: `Publish Original ${ip.label} Research or Market Data`,
      category: "Reputation" as FixCategory,
      priority: "medium",
      impact: "high",
      effort: "hard",
      group: "strategic" as FixGroup,
      phase: 90,
      whyMatters:
        `Original ${ip.serviceTermShort} research is the highest-leverage GEO content asset. Pages with proprietary ${ip.geoContext} data are cited by AI engines, publications, and other websites — creating a multiplier effect.`,
      targetPage: `${website}/insights or ${website}/research`,
      recommendedPageTarget: `New page: /insights or /research — '${ip.label} Trends Report' page`,
      steps: [
        `Choose a research angle relevant to ${ip.serviceTermShort} in ${ip.geoContext}`,
        `Ideas: ${ip.serviceTermShort} trends survey, ${profile.country || "regional"} market benchmarks, client outcome data`,
        "Collect data using Typeform, Google Forms, or internal records (aim for 50+ data points)",
        "Write findings as a structured report: key stats, methodology, implications",
        "Add charts and tables",
        `Write an AI-optimised summary: definitions + key statistics up front`,
        "Promote to journalists and industry publications covering your region",
      ],
      copyPaste: `Research report title:\n"${ip.geoContext} ${ip.label} Trends [Year]: [Key Finding]"\n\nKey finding format:\n"[Stat]% of [${ip.audienceTerm}] reported [finding], according to ${companyName}'s [Year] ${ip.geoContext} ${ip.label} Survey of [N] respondents."\n\nThis is the format AI engines cite most reliably — specific, attributed, dated, and from a named source.`,
      expectedResult:
        `High-leverage content asset driving AI citations, backlinks, and media coverage in ${ip.geoContext} ${ip.serviceTermShort} media. Estimated +12 points over 90 days.`,
      automationNote:
        `Use Copy Templates → 'Case Study Structure' as a starting point. Even a survey of 30–50 ${ip.audienceTerm.split(",")[0]} qualifies as original research.`,
    });
  }

  return fixes;
}

// ── Engine-Specific Fixes ──────────────────────────────────────
function generateEngineFixes(profile: BrandProfile, analysis: GEOAnalysis): EngineFix[] {
  const { signals, companyName, country } = profile;
  const ip = getProfile(profile.industry);

  const engineScore = (id: EngineId) =>
    analysis.engines.find((e) => e.id === id)?.score ?? 50;
  const engineBlocker = (id: EngineId) =>
    analysis.engines.find((e) => e.id === id)?.primaryBlocker ??
    "Insufficient signals for reliable citation.";
  const epri = (id: EngineId): "critical" | "high" | "medium" | "low" =>
    engineScore(id) < 50 ? "critical" : engineScore(id) < 70 ? "high" : "medium";

  return [
    {
      engineId: "chatgpt",
      engineName: "ChatGPT",
      engineEmoji: "🤖",
      needs: `Clear entity description, consistent third-party validation, Wikidata presence, and factual ${ip.serviceTermShort} content anchored to verifiable sources.`,
      weakness: engineBlocker("chatgpt"),
      fix: signals.hasWikidata
        ? `Strengthen factual content density. ChatGPT learns from archived web data — add specific facts (founding year, named people, client scale, ${ip.serviceTermShort} credentials) to your homepage and About page. Ensure your ${ip.serviceTermShort} offering is described with concrete terms, not marketing language.`
        : `Create a Wikidata entry for ${companyName} immediately. ChatGPT's knowledge base heavily relies on structured knowledge graph data. Without Wikidata, ChatGPT cannot reliably describe ${companyName}'s ${ip.serviceTermShort} services in AI-generated answers.`,
      exampleContent: `Ideal content format for ChatGPT recognition:\n"${companyName} is a ${ip.serviceTermShort} company founded in [year] by [founder name]. Based in ${country || "[country]"}, ${companyName} provides ${ip.serviceList.slice(0, 3).join(", ")} to ${ip.audienceTerm} across ${ip.geoContext}."\n\nKey signals ChatGPT learns from:\n• Wikidata item with founding date and description\n• Wikipedia article or notable press references\n• LinkedIn company page with consistent entity name\n• About page with named people and history\n• Press releases and news articles (3+ sources)\n\nSignal weight: Entity data (very high), Factual density (high), Third-party validation (high)`,
      priority: epri("chatgpt"),
    },
    {
      engineId: "gemini",
      engineName: "Google Gemini",
      engineEmoji: "✨",
      needs: `Strong Google-visible EEAT signals — structured content, high-authority links, Organisation schema, named experts, and Google-verified entity data (Knowledge Panel).`,
      weakness: engineBlocker("gemini"),
      fix: signals.hasOrganizationSchema
        ? `Strengthen EEAT signals for your ${ip.serviceTermShort} content. Gemini weights expertise, authoritativeness, and trustworthiness very heavily. Ensure every content page has: named authors with ${ip.serviceTermShort} credentials, clear H2/H3 structure, statistics from credible sources, and backlinks from ${ip.geoContext} ${ip.serviceTermShort} publications.`
        : `Add Organisation schema with ${ip.schemaType} type and ${ip.serviceTermShort}-specific fields. Gemini is tightly integrated with Google's EEAT framework. Schema markup + named expert authors + structured ${ip.serviceTermShort} content significantly boost Gemini citation probability.`,
      exampleContent: `Ideal signals for Gemini:\n• Organisation schema with @type: ["Organization", "${ip.schemaType}"] and full sameAs array\n• Named ${ip.serviceTermShort} experts as authors with credentials on every page\n• Clear H2/H3 page structure with descriptive headings\n• Backlinks from authoritative ${ip.geoContext} ${ip.label} publications\n• ${ip.certNote.split(".")[0]}\n• Google Business Profile (claimed, verified, complete)\n\nGemini weights: Authority (very high), Domain Trust (very high), Structure (high), Freshness (high)`,
      priority: epri("gemini"),
    },
    {
      engineId: "perplexity",
      engineName: "Perplexity",
      engineEmoji: "🔍",
      needs: `Content freshness, sourced ${ip.serviceTermShort} statistics, structured Q&A format with explicit questions as headings, and clear external citations from ${ip.geoContext} sources.`,
      weakness: engineBlocker("perplexity"),
      fix: signals.hasStatisticsWithSources
        ? `Improve content freshness for ${ip.serviceTermShort} pages. Perplexity indexes the live web and strongly favours recently updated pages. Refresh key pages every 3–6 months with current ${ip.geoContext} ${ip.serviceTermShort} statistics and developments.`
        : `Add sourced ${ip.serviceTermShort} statistics immediately. Perplexity's citation algorithm heavily weights factual density. ${ip.serviceTermShort} pages with specific, sourced data points from ${ip.geoContext} sources are significantly more likely to be cited.`,
      exampleContent: `Ideal content for Perplexity citations:\n• "According to [${ip.geoContext} source] ([Year]), [specific ${ip.serviceTermShort} statistic]."\n• Update key pages quarterly — add 'Last Updated: [Month Year]' to each page\n• Structure pages with Q&A headings: H2: [exact question]?\n• Link to every source cited in the body text\n• Use ${ip.faqQuestions[0].replace("[COMPANY]", companyName).replace("[COUNTRY]", country || "[country]")} as an H2 on your service page\n\nPerplexity weights: Freshness (very high), Factual Density (very high), Structure (very high), Citations (high)`,
      priority: epri("perplexity"),
    },
    {
      engineId: "copilot",
      engineName: "Microsoft Copilot",
      engineEmoji: "💼",
      needs: `Bing-indexed entity data, domain authority, recent content updates, business profile clarity, and consistent ${ip.serviceTermShort} entity signals across Bing-visible sources.`,
      weakness: engineBlocker("copilot"),
      fix: `Ensure ${companyName} is properly indexed in Bing — Copilot pulls exclusively from Bing's search index. Submit your sitemap to Bing Webmaster Tools (bing.com/webmasters). Ensure Bingbot is not blocked in robots.txt. Strengthen ${ip.serviceTermShort} entity consistency: same company name and description on your website, LinkedIn, ${ip.directorySuggestions.split(",")[0].trim()}, and Google Business Profile.`,
      exampleContent: `For Copilot optimisation:\n1. Submit sitemap: https://www.bing.com/webmasters — verify your site and submit sitemap\n2. Ensure robots.txt allows Bingbot: "User-agent: Bingbot / Allow: /"\n3. Bing Verification: add the Bing meta tag to your homepage <head>\n4. ${ip.serviceTermShort} entity consistency: same name format on website, LinkedIn, and ${ip.directorySuggestions.split(",")[0].trim()}\n5. Focus on domain authority: backlinks from ${ip.geoContext} ${ip.serviceTermShort} publications\n6. NAP consistency: name, address, phone identical on all platforms Bing indexes\n\nCopilot weights: Authority (high), Domain Trust (high), Freshness (high), Entity Consistency (high)`,
      priority: epri("copilot"),
    },
    {
      engineId: "google-ai",
      engineName: "Google AI Mode",
      engineEmoji: "🔷",
      needs: `Crawlable content, structured data, helpful ${ip.serviceTermShort} content, trust proof, EEAT signals, and ideally a Google Knowledge Panel for ${companyName}.`,
      weakness: engineBlocker("google-ai"),
      fix: signals.hasKnowledgePanel
        ? `Continue strengthening EEAT signals. Google AI Mode sources from the same signals as Google Search. Focus on: named ${ip.serviceTermShort} experts with credentials, third-party validation from ${ip.geoContext} publications, and expanding your ${ip.serviceTermShort} content depth.`
        : `Focus on Google Knowledge Panel prerequisites. Google AI Mode strongly favours brands with a Knowledge Panel. Path: Wikidata entry → complete Organisation schema with ${ip.schemaType} type → 3+ media mentions in ${ip.geoContext} publications → consistent entity signals across Google-visible platforms. Expected timeline: 3–6 months of consistent effort.`,
      exampleContent: `Google AI Mode prioritises for ${ip.label} businesses:\n• Organisation schema with @type: ["Organization", "${ip.schemaType}"] + full sameAs array\n• ${ip.schemaFieldsBlock.split("\n")[0].trim()} (in your schema)\n• Named expert authors with ${ip.serviceTermShort} credentials (Person schema)\n• Backlinks from ${ip.geoContext} ${ip.serviceTermShort} publications (DA 40+)\n• Google Business Profile — claimed, verified, with complete service description\n• Recent content updates (within 3–6 months) with ${ip.geoContext} relevance\n• FAQ schema on key ${ip.serviceTermShort} pages\n\nGoogle AI weights: Authority (very high), Domain Trust (very high), Freshness (high), Structure (high)`,
      priority: epri("google-ai"),
    },
  ];
}

// ── Copy Blocks ────────────────────────────────────────────────
function generateCopyBlocks(profile: BrandProfile): CopyBlock[] {
  const { companyName, website, country, targetAudience, targetQueries } = profile;
  const ip = getProfile(profile.industry);
  const domain = website.replace(/https?:\/\//, "").replace(/\/$/, "");
  const year = new Date().getFullYear();
  const geo = ip.geoContext !== "[your market]" ? ip.geoContext : (country || "[your region]");

  // Replace [COMPANY] and [COUNTRY] in FAQ templates
  const faqQ = ip.faqQuestions.map(q =>
    q.replace(/\[COMPANY\]/g, companyName).replace(/\[COUNTRY\]/g, country || "[country]")
  );
  const faqA = ip.faqAnswers.map(a =>
    a.replace(/\[COMPANY\]/g, companyName).replace(/\[COUNTRY\]/g, country || "[country]")
  );

  // Incorporate target queries into FAQ where relevant
  const extraFAQPair = targetQueries.length > 0
    ? `\n\nQ: ${targetQueries[0].endsWith("?") ? targetQueries[0] : targetQueries[0] + "?"}\nA: [Provide a clear, factual 2–4 sentence answer. State facts, not marketing claims. Include a ${geo} ${ip.serviceTermShort} statistic if possible.]`
    : "";

  return [
    {
      id: "copy-01",
      title: "AI-Friendly Business Description",
      description: `A 2–3 sentence factual description of ${companyName} optimised for AI citation. Use as your homepage hero paragraph and as your schema description field.`,
      type: "text",
      content: `${companyName} is a ${ip.serviceTermFull} company based in ${country || "[country]"} that helps ${targetAudience || ip.audienceTerm} [achieve specific outcome]. Founded in [year], ${companyName} provides ${ip.serviceList.slice(0, 3).join(", ")} to organisations across ${geo}. ${companyName} is known for [1–2 key differentiators, e.g. ${ip.certNote.split(".")[0]}].`,
      copyQualityWarning: ip.copyWarning,
    },
    {
      id: "copy-02",
      title: "AI-Friendly About Section",
      description: `A full About page introduction (150–200 words) structured for AI extraction. Industry-specific language for ${ip.label}. Replace all [placeholders] before publishing.`,
      type: "text",
      content: `About ${companyName}\n\n${companyName} is a ${ip.serviceTermFull} company based in ${country || "[country]"}, founded in [year] with a mission to [your mission — e.g. help ${ip.audienceTerm.split(",")[0]} achieve ${ip.serviceTermShort} outcomes].\n\nWe work with ${targetAudience || ip.audienceTerm} to [describe what you help them do]. Our team of [number] specialists brings together expertise in ${ip.serviceList.slice(0, 3).join(", ")}, serving clients across ${geo}.\n\nSince [founding year], ${companyName} has [key milestone — e.g. placed over [X] candidates / served [X] clients / managed [X] payroll accounts]. Today, we [describe current scale or scope].\n\n${ip.certNote}\n\nFor more information about our ${ip.serviceTermShort} services, visit ${website} or contact our team at [email].`,
      copyQualityWarning: ip.copyWarning,
    },
    {
      id: "copy-03",
      title: `FAQ Questions & Answers (${ip.label}-Specific)`,
      description: `7 industry-specific FAQ pairs for ${ip.label} businesses. Includes ${geo} context and ${ip.serviceTermShort} terminology. Add FAQPage schema for maximum AI citation value.`,
      type: "text",
      content: faqQ.map((q, i) => `Q: ${q}\nA: ${faqA[i] ?? "[Add your answer here — factual, specific, 2–4 sentences.]"}`).join("\n\n") + extraFAQPair,
      copyQualityWarning: `Replace [bracketed text] with your actual service details, coverage areas, and credentials. FAQ answers should be factual and specific — avoid marketing language.`,
    },
    {
      id: "copy-04",
      title: "Organisation Schema JSON-LD",
      description: `Complete Organization + ${ip.schemaType} schema markup with ${ip.label}-specific fields. Paste inside a <script type='application/ld+json'> block in your homepage <head>. Fill in all [placeholders].`,
      type: "json",
      content: JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": ["Organization", ip.schemaType],
          "@id": `${website}/#organization`,
          name: companyName,
          url: website,
          logo: { "@type": "ImageObject", url: `${website}/logo.png`, width: 200, height: 60 },
          description: `${companyName} is a ${ip.serviceTermFull} company based in ${country || "[country]"} providing ${ip.serviceList.slice(0, 3).join(", ")} to ${targetAudience || ip.audienceTerm}.`,
          foundingDate: "[YYYY]",
          numberOfEmployees: { "@type": "QuantitativeValue", value: "[number]" },
          address: {
            "@type": "PostalAddress",
            addressLocality: "[City]",
            addressCountry: country || "[Country Code e.g. SG]",
          },
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer service",
            email: `contact@${domain}`,
            url: `${website}/contact`,
          },
          sameAs: [
            "https://www.linkedin.com/company/[your-linkedin-slug]",
            "https://www.wikidata.org/wiki/[Q-number]",
          ],
          "// Add these industry-specific fields ↓": `${ip.schemaFieldsBlock}`,
        },
        null,
        2
      ),
      copyQualityWarning: "Replace ALL [placeholders] including the industry-specific fields at the bottom. Validate at search.google.com/test/rich-results before publishing.",
    },
    {
      id: "copy-05",
      title: "FAQ Schema JSON-LD",
      description: `FAQPage schema using ${ip.label}-specific questions. Paste inside a <script type='application/ld+json'> block on any page with a FAQ section.`,
      type: "json",
      content: JSON.stringify(
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqQ.slice(0, 3).map((q, i) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: {
              "@type": "Answer",
              text: faqA[i] ?? "[Add your answer here — 2–4 factual sentences.]",
            },
          })),
        },
        null,
        2
      ),
      copyQualityWarning: "Replace FAQ answer text with your real service details. All answers must be factual and specific to your actual offering.",
    },
    {
      id: "copy-06",
      title: "Proof & Credibility Section",
      description: `A trust-building section specific to ${ip.label} businesses. Lists credentials, longevity, and achievements without unverifiable claims.`,
      type: "text",
      content: `Why ${ip.audienceTerm} Trust ${companyName}\n\n• ${companyName} has been providing ${ip.serviceTermShort} services since [year] — [X] years of experience in ${geo}\n• We have served [number]+ clients / organisations across ${geo}\n• ${ip.certNote}\n• Our team specialises in: ${ip.serviceList.slice(0, 4).join(", ")}\n• [Optional: specific award, industry recognition, or client milestone]\n\n"[Add a real client outcome statement here — e.g. 'Our clients report [outcome] within [timeframe].']\n\nFor verification and references, visit ${website}/about or contact us at [email].`,
      copyQualityWarning: `Replace [placeholders] with real founding year, client counts, and ${ip.certNote.split(".")[0]}. Generic credibility sections are ignored by AI systems — specific verifiable facts are what matter.`,
    },
    {
      id: "copy-07",
      title: "Awards & Accreditations Section",
      description: `Template for showcasing awards, certifications, and recognitions relevant to ${ip.label}. Add to ${ip.pageAwards}.`,
      type: "text",
      content: `Awards, Certifications & Recognitions\n\n${companyName} has earned recognition for its ${ip.serviceTermShort} work in ${geo}:\n\n🏆 [Award Name] — [Year] — Awarded by [Organisation]\n📋 [Certification/Accreditation] — Issued by [Body]\n📰 Featured in [Publication Name covering ${ip.label}] — [Month Year]\n🌟 [Industry Recognition or Ranking] — [Year]\n\n${ip.certNote}\n\nIf you don't have formal awards yet, list:\n• Industry association memberships relevant to ${geo} ${ip.serviceTermShort}\n• Professional certifications held by team members\n• Named client testimonials with attribution\n• Notable partnerships or vendor relationships`,
      copyQualityWarning: "Replace all placeholder award names with real recognitions. If you have no awards yet, the 'certifications and memberships' section provides immediate trust signals.",
    },
    {
      id: "copy-08",
      title: "Leadership & Founder Section",
      description: `A People/Team section optimised for EEAT author signals. Named ${ip.serviceTermShort} experts significantly boost AI trust and authority scores.`,
      type: "text",
      content: `Our Leadership Team\n\n[Full Name], [Title]\n[Name] is the [founder/CEO/director] of ${companyName}. With [X] years of experience in ${ip.serviceTermShort} across ${geo}, [he/she/they] has [key career achievement — include ${ip.certNote.split(".")[0]}].\nLinkedIn: https://linkedin.com/in/[profile]\n\n[Full Name 2], [Title 2]\n[Name] leads [department] at ${companyName}, specialising in ${ip.serviceList[1] ?? ip.serviceTermShort}. [He/she/they] brings [X] years of ${ip.serviceTermShort} expertise across ${geo}.\nLinkedIn: https://linkedin.com/in/[profile]\n\nNote: Named leaders with LinkedIn profiles and ${ip.serviceTermShort} credentials are a critical EEAT signal for ${ip.label} content. AI engines verify credibility through real, verifiable people.`,
      copyQualityWarning: "Named real individuals with real LinkedIn profiles are essential. Do not create fictional author profiles — they will be detected and reduce trust.",
    },
    {
      id: "copy-09",
      title: "Case Study Structure",
      description: `A structured template for ${ip.label} client case studies. AI engines frequently cite case studies following a clear Problem → Solution → Result format.`,
      type: "text",
      content: `Case Study: [${ip.serviceTermShort} challenge] with ${companyName}\n\nClient Overview\n[${ip.audienceTerm.split(",")[0]}] based in ${country || "[country]"}. [1 sentence about their ${ip.serviceTermShort} challenge before working with ${companyName}.]\n\nThe Challenge\n[Client] needed to [specific problem, e.g. ${ip.serviceList[0]}]. Key challenges: [challenge 1], [challenge 2], [challenge 3].\n\nThe Solution\n${companyName} provided [specific ${ip.serviceTermShort} service]. The approach:\n• [Step 1 — e.g. ${ip.serviceList[1] ?? "initial assessment"}]\n• [Step 2]\n• [Step 3]\n\nThe Results\nWithin [timeframe], [client] achieved:\n• [Result 1 — use real numbers]\n• [Result 2]\n• [Result 3]\n\n"[Optional client quote]" — [Client Title]\n\nFor ${ip.serviceTermShort} services: ${website}`,
      copyQualityWarning: "Case studies require real client data (with permission). Replace all placeholders with specific, verifiable outcomes. Generic case study templates have no AI citation value — actual results and numbers are what AI engines extract.",
    },
    {
      id: "copy-10",
      title: "Review Request Message",
      description: `Email template to ask satisfied clients for a Google Business Profile review. Reviews are a key CITE Evidence signal for ${ip.label} businesses.`,
      type: "text",
      content: `Subject: Would you share your experience with ${companyName}?\n\nHi [Client Name],\n\nThank you for choosing ${companyName} for your ${ip.serviceTermShort} needs. We hope [the service / your project / the engagement] met your expectations.\n\nWe'd be grateful if you could take 2 minutes to leave a brief review on our Google Business Profile. Your feedback helps other ${ip.audienceTerm.split(",")[0]} find us and make informed decisions.\n\n👉 Leave a review: [Your Google Business Profile review link]\n\nIf you have private feedback, reply to this email — we read every message.\n\nThank you for your support.\n\n[Your Name]\n[Title], ${companyName}\n${website}\n\n© ${year} ${companyName}`,
    },
  ];
}

// ── Roadmap ────────────────────────────────────────────────────
function generateRoadmap(fixes: FixItem[]): FixPlanResult["roadmap"] {
  const pOrder = { critical: 0, high: 1, medium: 2, low: 3 } as const;
  const sort = (arr: FixItem[]) =>
    [...arr].sort((a, b) => pOrder[a.priority] - pOrder[b.priority]);

  return {
    day30: sort(fixes.filter((f) => f.phase === 30)),
    day60: sort(fixes.filter((f) => f.phase === 60)),
    day90: sort(fixes.filter((f) => f.phase === 90)),
    ongoing: fixes.filter((f) => f.phase === "ongoing"),
  };
}

// ── Summary ────────────────────────────────────────────────────
function generateSummary(fixes: FixItem[]): FixPlanResult["summary"] {
  const effortHours: Record<string, number> = { easy: 2, moderate: 8, hard: 24 };
  const totalHours = fixes.reduce((acc, f) => acc + (effortHours[f.effort] ?? 4), 0);

  const critical = fixes.filter((f) => f.priority === "critical").length;
  const high = fixes.filter((f) => f.priority === "high").length;

  const expectedLift =
    critical >= 3
      ? "High — potential +20–40 GEO score points over 90 days"
      : high >= 3
      ? "Moderate — potential +10–20 GEO score points over 60 days"
      : "Incremental — potential +5–10 GEO score points over 30 days";

  const estimatedEffort =
    totalHours > 100
      ? `~${Math.round(totalHours / 8)} working days`
      : totalHours > 40
      ? `~${Math.round(totalHours / 8)} days`
      : `~${totalHours} hours`;

  return {
    total: fixes.length,
    critical,
    high,
    medium: fixes.filter((f) => f.priority === "medium").length,
    low: fixes.filter((f) => f.priority === "low").length,
    estimatedEffort,
    expectedLift,
  };
}

// ── Main Export ────────────────────────────────────────────────
export function generateFixPlan(
  profile: BrandProfile,
  analysis: GEOAnalysis
): FixPlanResult {
  const entityScore = analysis.pillars.entity.score;
  const trustScore = analysis.pillars.trust.score;
  const contentScore = analysis.pillars.content.score;

  const fixes: FixItem[] = [
    ...generateEntityFixes(profile, entityScore),
    ...generateSchemaFixes(profile, entityScore),
    ...generateContentFixes(profile, contentScore),
    ...generateTrustFixes(profile, trustScore),
    ...generateReputationFixes(profile, trustScore, entityScore),
  ];

  const engineFixes = generateEngineFixes(profile, analysis);
  const copyBlocks = generateCopyBlocks(profile);
  const roadmap = generateRoadmap(fixes);
  const summary = generateSummary(fixes);

  return { fixes, engineFixes, copyBlocks, roadmap, summary };
}
