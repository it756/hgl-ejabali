import { SectionHeading } from '@/components/molecules/SectionHeading/SectionHeading';
import { BlogCard } from '@/components/organisms/BlogCard/BlogCard';
import { BlogPost } from '@/types/blog';

export const blogPosts: BlogPost[] = [
  {
    id: 1,
    title: "Summer's Most Elegant Accessories",
    excerpt:
      "Discover this season's most sophisticated accessories that blend timeless elegance with modern design.",
    image: '/images/blog/post-1.jpg',
    category: 'Accessories',
    href: '#'
  },
  {
    id: 2,
    title: 'The Season’s Hottest Trends',
    excerpt:
      'From bold colors to nostalgic silhouettes, explore the must-have looks defining this season’s fashion narrative.',
    image: '/images/blog/post-2.jpg',
    category: 'Style guide',
    href: '#'
  },
  {
    id: 3,
    title: 'Minimalist Outerwear Trends',
    excerpt:
      'Explore the latest minimalist outerwear pieces that combine functionality with clean aesthetics.',
    image: '/images/blog/post-3.jpg',
    category: 'Trends',
    href: '#'
  }
];

export function BlogSection() {
  return (
    <section
      className="w-full"
      data-testid="blog-section"
    >
      <SectionHeading title="Stay up to date" />
      <ul className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {blogPosts.map((post) => (
          <li key={post.id}>
            <BlogCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  );
}
