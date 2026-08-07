export const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

export const getAvatarColors = (baseColor: string): string[] => {
  const colorMap: Record<string, string[]> = {
    '#F43F5E': ['#881337', '#881337', '#F43F5E', '#FDA4AF', '#FDA4AF'], // Rose
    '#3B82F6': ['#1E3A8A', '#1E3A8A', '#3B82F6', '#93C5FD', '#93C5FD'], // Blue
    '#10B981': ['#064E3B', '#064E3B', '#10B981', '#6EE7B7', '#6EE7B7'], // Emerald
    '#F59E0B': ['#78350F', '#78350F', '#F59E0B', '#FCD34D', '#FCD34D'], // Amber
    '#8B5CF6': ['#4C1D95', '#4C1D95', '#8B5CF6', '#C4B5FD', '#C4B5FD'], // Violet
    '#06B6D4': ['#164E63', '#164E63', '#06B6D4', '#67E8F9', '#67E8F9'], // Cyan
    '#EC4899': ['#831843', '#831843', '#EC4899', '#F9A8D4', '#F9A8D4'], // Pink
    '#EAB308': ['#713F12', '#713F12', '#EAB308', '#FDE047', '#FDE047'], // Yellow
  };

  // Return the specific palette if matched, otherwise fallback to the default palette
  return colorMap[baseColor.toUpperCase()] || PALETTE;
};
