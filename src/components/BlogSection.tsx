import { useEffect, useState } from 'react';
import { ArrowRight, Clock, X } from 'lucide-react';
import { BLOG_POSTS } from '@/data';
import type { BlogPost } from '@/types';
import { useCloseOnBack } from '@/utils/backButton';

/** Shows the admin's blog posts, or the built-in ones until the admin adds their own. */
export function BlogSection({ posts }: { posts?: BlogPost[] } = {}) {
  const blogPosts = posts?.length ? posts : BLOG_POSTS;
  const [openPost, setOpenPost] = useState<BlogPost | null>(null);
  useCloseOnBack(openPost !== null, () => setOpenPost(null));

  return (
    <section id="blog" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="reveal mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-palm-500">
            From the Blog
          </p>
          <h2 className="mt-1 text-2xl font-extrabold text-palm-900 sm:text-3xl">
            Fresh reads & hydration tips
          </h2>
        </div>
        <a
          href="#blog"
          className="hidden items-center gap-1 text-sm font-semibold text-palm-600 hover:text-palm-800 sm:flex"
        >
          View All Posts <ArrowRight size={16} />
        </a>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {blogPosts.map((post, i) => (
          <article
            key={post.id}
            role="button"
            tabIndex={0}
            aria-label={`Read: ${post.title}`}
            onClick={() => setOpenPost(post)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setOpenPost(post);
              }
            }}
            className="reveal group cursor-pointer overflow-hidden rounded-3xl bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-palm-500"
            style={{ transitionDelay: `${i * 80}ms` }}
          >
            <div className="relative h-48 overflow-hidden">
              <img
                src={post.image}
                alt={post.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <span className="absolute left-3 top-3 chip bg-white/90 text-[10px] uppercase tracking-wide text-palm-700">
                {post.category}
              </span>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-palm-500">{post.readTime}</p>
              <h3 className="mt-1 text-lg font-extrabold leading-tight text-palm-900 group-hover:text-palm-700">
                {post.title}
              </h3>
              <p className="mt-2 text-sm text-palm-600 line-clamp-3">{post.excerpt}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-coral-600">
                Read More <ArrowRight size={15} />
              </span>
            </div>
          </article>
        ))}
      </div>

      <BlogPostModal post={openPost} onClose={() => setOpenPost(null)} />
    </section>
  );
}

function BlogPostModal({ post, onClose }: { post: BlogPost | null; onClose: () => void }) {
  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [post, onClose]);

  if (!post) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-6 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
    >
      <div
        className="relative flex flex-col max-h-[92dvh] w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-cream-50 shadow-lift border border-palm-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close article"
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-palm-700 shadow-soft hover:bg-white hover:text-palm-900 transition cursor-pointer"
        >
          <X size={18} />
        </button>
        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll pb-safe no-scrollbar">
          <div className="relative h-48 sm:h-64 shrink-0 overflow-hidden">
            <img src={post.image} alt={post.title} className="h-full w-full object-cover" />
            <span className="absolute left-4 top-4 chip bg-white/90 text-[10px] uppercase tracking-wide text-palm-700">
              {post.category}
            </span>
          </div>
          <div className="p-5 sm:p-8">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-palm-500">
              <Clock size={13} /> {post.readTime}
            </p>
            <h2 className="mt-1 font-display text-xl sm:text-3xl font-extrabold leading-tight text-palm-900">
              {post.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base font-semibold text-palm-700">{post.excerpt}</p>
            <div className="mt-4 space-y-3 text-sm sm:text-base leading-relaxed text-palm-700">
              {post.content.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn-primary mt-6 inline-flex items-center gap-2 px-5 py-3 text-sm font-bold"
            >
              Shop Fresh Coconuts <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
