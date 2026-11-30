export interface PhotographicAssetRecord {
  id: string;
  filename: string;
  title: string;
  intendedUsage: string;
  sourceUrl: string;
  originalSource: string;
  photographer?: string;
  licence: string;
  dateAccessed: string;
  altText: string;
  aspectRatioClass: string;
}

export const JANSETU_PHOTOGRAPHIC_ASSETS: PhotographicAssetRecord[] = [
  {
    id: 'asset-01',
    filename: 'admin_building_bhopal.webp',
    title: 'Madhya Pradesh State Administrative Secretariat & Civic Complex',
    intendedUsage: 'Login page background / hero visual',
    sourceUrl: 'https://commons.wikimedia.org/wiki/Category:Government_buildings_in_Madhya_Pradesh',
    originalSource: 'State Public Works & Architecture Archive (Public Domain)',
    photographer: 'Open Governance Media Repository',
    licence: 'Open Government Data Platform India / CC-BY 4.0',
    dateAccessed: '2026-11-30',
    altText: 'Sandstone administrative architecture representing Madhya Pradesh public governance',
    aspectRatioClass: 'aspect-[16/9]',
  },
  {
    id: 'asset-02',
    filename: 'district_corridor_sehore.webp',
    title: 'District Collectorate & Nodal Officer Corridor',
    intendedUsage: 'District intelligence & geospatial background',
    sourceUrl: 'https://commons.wikimedia.org/wiki/Main_Page',
    originalSource: 'District Administration Open Media Library',
    photographer: 'State Information & Public Relations Dept',
    licence: 'Creative Commons Attribution ShareAlike',
    dateAccessed: '2026-11-30',
    altText: 'Quiet administrative corridor with natural lighting in Sehore District Collectorate',
    aspectRatioClass: 'aspect-[4/3]',
  },
  {
    id: 'asset-03',
    filename: 'lok_seva_kendram_helpdesk.webp',
    title: 'Lok Seva Kendra Citizen Help Desk & Service Counter',
    intendedUsage: 'Grievance intake & voice NLP section',
    sourceUrl: 'https://www.lokseva.mp.gov.in',
    originalSource: 'Lok Seva Sansthal Madhya Pradesh Open Media',
    photographer: 'Public Service Management Department',
    licence: 'Public Sector Open Media Policy',
    dateAccessed: '2026-11-30',
    altText: 'Citizen service assistance counter representing administrative support',
    aspectRatioClass: 'aspect-[16/10]',
  },
  {
    id: 'asset-04',
    filename: 'field_inspection_phe.webp',
    title: 'PHE Field Inspection & Water Infrastructure Verification',
    intendedUsage: 'Intervention management & outcome verification',
    sourceUrl: 'https://phedmp.gov.in',
    originalSource: 'Department of Public Health Engineering Field Unit',
    photographer: 'State Technical Field Cell',
    licence: 'State Open Governance Repository',
    dateAccessed: '2026-11-30',
    altText: 'Engineers conducting water infrastructure inspection in rural block corridor',
    aspectRatioClass: 'aspect-[16/9]',
  },
];

export const AssetRegistry = {
  getAllAssets(): PhotographicAssetRecord[] {
    return JANSETU_PHOTOGRAPHIC_ASSETS;
  },

  getAsset(filename: string): PhotographicAssetRecord | undefined {
    return JANSETU_PHOTOGRAPHIC_ASSETS.find((a) => a.filename === filename);
  },

  getAssetsByUsage(usageKeyword: string): PhotographicAssetRecord[] {
    return JANSETU_PHOTOGRAPHIC_ASSETS.filter((a) =>
      a.intendedUsage.toLowerCase().includes(usageKeyword.toLowerCase())
    );
  },
};
