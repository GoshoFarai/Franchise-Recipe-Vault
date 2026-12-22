export const OWNER_NAME = "Farai Gosho";
export const YEAR = 2026;
export const FRANCHISE_NAME = "Del Forno";
export const CONTACT_EMAIL = "goshofarai@yahoo.com";
export const TERMS_VERSION = 1;

export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  admin: "Admin",
  manager: "Manager",
  chef: "Chef",
  staff: "Staff",
};

export function formatRoleDisplayName(role: string | null | undefined): string {
  const trimmed = (role || "").trim();
  if (!trimmed) return "";
  const mapped = ROLE_DISPLAY_NAMES[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export const LEGAL_COPY = {
  menuLabel: "About and legal",
  pageTitle: "About and legal",
  backLabel: "Back",
  loginCopyright: `© ${YEAR} ${OWNER_NAME}`,
  sections: [
    {
      heading: "Recipe Vault",
      paragraphs: [
        `Designed and built by ${OWNER_NAME}.`,
        `© ${YEAR} ${OWNER_NAME}. All rights reserved.`,
        `The Recipe Vault software, including its code, design, layout and interface text, is the property of ${OWNER_NAME}. It may not be copied, modified, reverse engineered, resold or redistributed without written permission.`,
      ],
    },
    {
      heading: "Recipe content",
      paragraphs: [
        `All recipes, specifications and related content in this app belong to ${FRANCHISE_NAME}. They are confidential and are shared for use within the franchise only. You may not sell, share, copy, export or use them privately or outside the franchise, including in any other business.`,
      ],
    },
    {
      heading: "Using this app",
      paragraphs: [
        "By using Recipe Vault you agree to use it only for your work in the franchise and to keep recipe content inside it. Access can be withdrawn at any time.",
      ],
    },
  ],
  contactHeading: "Contact",
  contactEmail: CONTACT_EMAIL,
} as const;
