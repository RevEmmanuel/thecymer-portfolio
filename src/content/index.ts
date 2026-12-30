import { autoPoster } from '@/lib/video';
import { categories, projects } from './projects';
import type { CategoryId, Project } from './types';

export { site, whatsappLink } from './site';
export { categories, projects };
export type * from './types';

/** Local covers in /thumbnails come in two sizes: `<slug>.webp` (540w) and `<slug>-sm.webp` (270w). */
const LOCAL_COVER = /^(\/thumbnails\/[\w-]+)\.webp$/;
const smallCover = (src: string) => src.replace(LOCAL_COVER, '$1-sm.webp');

export const posterOf = (p: Project, width = 800) => {
  if (p.poster) return width <= 280 ? smallCover(p.poster) : p.poster;
  return autoPoster(p.video, width) || '';
};

/** srcSet for a local cover, so phones can take the small one. Undefined for other posters. */
export const posterSrcSet = (p: Project) =>
  p.poster && LOCAL_COVER.test(p.poster) ? `${smallCover(p.poster)} 270w, ${p.poster} 540w` : undefined;

export const categoryLabel = (id: CategoryId) => categories.find((c) => c.id === id)?.label ?? id;

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);

export const featuredProjects = () => {
  const f = projects.filter((p) => p.featured);
  return f.length ? f : projects.slice(0, 6);
};

export const pad = (n: number, len = 2) => String(n).padStart(len, '0');
