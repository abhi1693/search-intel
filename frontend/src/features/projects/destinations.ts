export type Destination = {
  path: string;
  name: string;
  summary: string;
  live?: boolean;
};

export type Section = {
  name: string;
  items: readonly Destination[];
};

export const overview: Destination = {
  path: "/",
  name: "Overview",
  live: true,
  summary: "Compare organic search metrics for two reporting periods.",
};

// The sidebar and each planned page read from the same project roadmap.
export const intelligence = [
  {
    name: "Search intelligence",
    items: [
      {
        path: "/performance",
        name: "Organic performance",
        live: true,
        summary:
          "Compare daily clicks, impressions, click-through rate and search position.",
      },
      {
        path: "/search/keywords",
        name: "Keywords",
        summary:
          "See which queries bring people to the site and where rankings changed.",
      },
      {
        path: "/search/landing-pages",
        name: "Landing pages",
        summary:
          "Compare pages by search traffic and find URLs gaining or losing clicks.",
      },
      {
        path: "/search/indexing",
        name: "Indexing",
        summary:
          "Review indexed and excluded URLs by reason and last crawl date.",
      },
      {
        path: "/search/backlinks",
        name: "Backlinks",
        summary:
          "Find referring domains, their links and the pages they point to.",
      },
    ],
  },
  {
    name: "AI intelligence",
    items: [
      {
        path: "/ai/visibility",
        name: "AI visibility",
        summary:
          "Compare how often the site appears in answers across AI services.",
      },
      {
        path: "/ai/citations",
        name: "Citations & mentions",
        summary:
          "Separate linked citations from brand mentions and inspect the pages cited.",
      },
      {
        path: "/ai/prompts",
        name: "Prompt monitoring",
        summary:
          "Track answers to the same prompts over time and compare the sources they cite.",
      },
      {
        path: "/ai/crawlers",
        name: "AI crawlers",
        summary:
          "Review which AI crawlers visit the site, which URLs they request and how the server responds.",
      },
      {
        path: "/ai/discoverability",
        name: "Discoverability",
        summary:
          "Check whether AI services can reach and interpret important site content.",
      },
    ],
  },
  {
    name: "Content intelligence",
    items: [
      {
        path: "/content/programmatic-seo",
        name: "Programmatic SEO",
        summary:
          "Compare groups of generated pages by index coverage and organic traffic.",
      },
      {
        path: "/content/templates",
        name: "Page templates",
        summary:
          "Group related URLs by template and compare how each template performs.",
      },
      {
        path: "/content/performance",
        name: "Content performance",
        summary:
          "Follow traffic to published content and spot pages losing search visibility.",
      },
      {
        path: "/content/quality",
        name: "Content quality",
        summary: "Find thin, overlapping or outdated pages to review.",
      },
    ],
  },
  {
    name: "Technical SEO",
    items: [
      {
        path: "/technical/site-audit",
        name: "Site audit",
        summary:
          "Review technical issues by severity and the URLs they affect.",
      },
      {
        path: "/technical/crawl",
        name: "Crawl explorer",
        summary:
          "Inspect response codes, redirects, canonical URLs and crawl depth.",
      },
      {
        path: "/technical/internal-links",
        name: "Internal links",
        summary:
          "Trace links between pages and find URLs with few or no internal links.",
      },
      {
        path: "/technical/web-vitals",
        name: "Core Web Vitals",
        summary:
          "Compare loading speed, responsiveness and visual stability by device.",
      },
    ],
  },
  {
    name: "Revenue intelligence",
    items: [
      {
        path: "/revenue/overview",
        name: "Revenue overview",
        summary: "Compare revenue by channel and reporting period.",
      },
      {
        path: "/revenue/attribution",
        name: "Attribution",
        summary:
          "Trace purchases back to the channels and landing pages that contributed.",
      },
      {
        path: "/revenue/conversions",
        name: "Conversions",
        summary:
          "Review completed goals and conversion rates for each traffic source.",
      },
      {
        path: "/revenue/campaigns",
        name: "Campaign performance",
        summary: "Compare campaign traffic, purchases and attributed revenue.",
      },
      {
        path: "/revenue/purchase-timing",
        name: "Purchase timing",
        summary:
          "Measure the time between a first visit and a completed purchase.",
      },
    ],
  },
] as const satisfies readonly Section[];

export const actions: Section = {
  name: "Actions",
  items: [
    {
      path: "/actions/recommendations",
      name: "Recommendations",
      summary:
        "Review suggested changes and the search data behind each suggestion.",
    },
    {
      path: "/actions/alerts",
      name: "Alerts",
      summary:
        "Review changes in search traffic, indexing and source availability.",
    },
  ],
};
export const configuration: Section = {
  name: "Configuration",
  items: [
    {
      path: "/sources",
      name: "Connectors",
      live: true,
      summary: "Manage source connections and their sync schedules.",
    },
    {
      path: "/configuration/data-health",
      name: "Data health",
      summary:
        "Check for late updates, missing dates and gaps in source coverage.",
    },
    {
      path: "/configuration/project-settings",
      name: "Project settings",
      summary: "Manage the project name, website and reporting preferences.",
    },
  ],
};
export const account: Destination = {
  path: "/account/settings",
  name: "Account settings",
  summary: "Manage personal preferences that apply across projects.",
};
export const sections: readonly Section[] = [
  ...intelligence,
  actions,
  configuration,
];
export const destinations = [
  overview,
  ...sections.flatMap((section) => section.items),
  account,
];
export function sectionFor(path: string) {
  return sections.find((section) =>
    section.items.some((item) => item.path === path),
  );
}
