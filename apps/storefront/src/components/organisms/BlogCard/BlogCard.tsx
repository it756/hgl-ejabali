import Image from 'next/image';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ArrowRightIcon } from '@/icons';
import { BlogPost } from '@/types/blog';

export function BlogCard({ post }: { post: BlogPost }) {
  return (
    <LocalizedClientLink
      href={post.href}
      className="group flex h-full flex-col"
      data-testid="blog-card"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-secondary">
        <Image
          loading="lazy"
          sizes="(min-width: 1024px) 33vw, 100vw"
          src={decodeURIComponent(post.image)}
          alt=""
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-4">
        <span className="label-caps text-secondary">{post.category}</span>
        <h3 className="heading-sm text-primary">{post.title}</h3>
        <p className="text-md line-clamp-2 text-secondary">{post.excerpt}</p>
        <span className="label-md mt-auto inline-flex items-center gap-2 pt-2 text-primary underline-offset-4 group-hover:underline">
          Read more
          <ArrowRightIcon size={16} />
        </span>
      </div>
    </LocalizedClientLink>
  );
}
