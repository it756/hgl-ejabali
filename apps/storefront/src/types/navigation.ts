/** Slim category shape for navigation, so client components don't receive whole catalogue records. */
export type NavCategory = {
  id: string;
  handle: string;
  name: string;
  children: NavCategory[];
};
