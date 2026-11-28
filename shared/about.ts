export interface AboutSection { heading: string; body: string }
export interface AboutContent {
  heading: string;
  intro: string;
  sections: AboutSection[];
  shopLabel: string;
  seoTitle: string;
  seoDescription: string;
}
export const ABOUT_LIMITS = { heading: 100, intro: 2500, sectionHeading: 100, sectionBody: 5000, sections: 12, shopLabel: 80, seoTitle: 70, seoDescription: 160 } as const;
export const DEFAULT_ABOUT: AboutContent = {
  "heading": "About Jame Bouquets",
  "intro": "We are Jame Bouquets, a handmade gifting brand from Berhampore, West Bengal. We make flowers and little keepsakes for the moments when you want to give someone something personal.",
  "sections": [
    {
      "heading": "What we make",
      "body": "Our collection includes ribbon flower bouquets, pipe cleaner flowers, handmade keychains and decorative gifts. We work with different colours, sizes and arrangements, so you can choose a piece that feels right for the person receiving it."
    },
    {
      "heading": "Why handmade flowers?",
      "body": "A bouquet can be more than a gift for a single day. Ribbon and pipe cleaner flowers do not need water and can be kept on display with a little care. We enjoy making pieces that can remind someone of an anniversary, a birthday or an ordinary day made special."
    },
    {
      "heading": "Find a gift that feels personal",
      "body": "Browse our collection to compare photos, available sizes and prices. If you have a particular colour or occasion in mind, you can enquire about a custom arrangement through our store. Check delivery availability for your PIN code before ordering."
    },
    {
      "heading": "Get to know us",
      "body": "Find gift ideas and care advice on the Jame Bouquets blog, or follow our work on Instagram."
    }
  ],
  "shopLabel": "Explore our collection",
  "seoTitle": "About Jame Bouquets | Handmade Flowers and Gifts",
  "seoDescription": "Meet Jame Bouquets, a handmade flower and gifting brand from Berhampore, West Bengal. Explore our ribbon bouquets, pipe cleaner flowers and keepsakes."
};

export function readAboutContent(input: unknown): AboutContent {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid About Us content.');
  const value = input as Record<string, unknown>;
  function field(raw: unknown, label: string, max: number) {
    if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > max) throw new Error(label + ' must contain between 1 and ' + max + ' characters.');
    return raw.trim();
  }
  if (!Array.isArray(value.sections) || value.sections.length > ABOUT_LIMITS.sections) throw new Error('Use up to 12 content sections.');
  return {
    heading: field(value.heading, 'Page heading', ABOUT_LIMITS.heading),
    intro: field(value.intro, 'Introduction', ABOUT_LIMITS.intro),
    sections: value.sections.map((section, index) => {
      if (!section || typeof section !== 'object' || Array.isArray(section)) throw new Error('Invalid content section.');
      return { heading: field(section.heading, 'Section ' + (index + 1) + ' heading', ABOUT_LIMITS.sectionHeading), body: field(section.body, 'Section ' + (index + 1) + ' text', ABOUT_LIMITS.sectionBody) };
    }),
    shopLabel: field(value.shopLabel, 'Shop button label', ABOUT_LIMITS.shopLabel),
    seoTitle: field(value.seoTitle, 'SEO title', ABOUT_LIMITS.seoTitle),
    seoDescription: field(value.seoDescription, 'SEO description', ABOUT_LIMITS.seoDescription),
  };
}
