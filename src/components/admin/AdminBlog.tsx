import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, FileText, Plus, Save, Trash2, Upload } from 'lucide-react';
import type { BlogPost, StoreSettings } from '@/types';
import { BLOG_POSTS } from '@/data';
import { readAndOptimizeImage } from '@/utils/image';
import { cn } from '@/utils/cn';

interface Props {
  settings: StoreSettings;
  onSaveSettings?: (settings: Partial<StoreSettings>) => Promise<unknown>;
  showToast: (message: string, duration?: number) => void;
}

const postsFrom = (settings: StoreSettings) => (settings.blogPosts?.length ? settings.blogPosts : BLOG_POSTS);

/** Admin tab: add, edit, reorder and delete the blog posts shown on the website. */
export function AdminBlog({ settings, onSaveSettings, showToast }: Props) {
  const [posts, setPosts] = useState<BlogPost[]>(() => postsFrom(settings));
  const [openId, setOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPosts(postsFrom(settings));
  }, [settings.blogPosts]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (index: number, patch: Partial<BlogPost>) => setPosts(posts.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  const move = (index: number, step: number) => {
    const target = index + step;
    if (target < 0 || target >= posts.length) return;
    const next = [...posts];
    [next[index], next[target]] = [next[target], next[index]];
    setPosts(next);
  };

  const addPost = () => {
    const post: BlogPost = { id: `post-${Date.now()}`, title: '', excerpt: '', image: '', category: 'Wellness', readTime: '3 min read', content: [] };
    setPosts([post, ...posts]);
    setOpenId(post.id);
  };

  const save = async () => {
    setError('');
    const missing = posts.find((p) => !p.title.trim() || !p.image.trim());
    if (missing) {
      setOpenId(missing.id);
      return setError('Every post needs a title and a picture.');
    }
    if (!onSaveSettings) return;
    setSaving(true);
    try {
      await onSaveSettings({ blogPosts: posts });
      showToast('Blog posts saved! They are now live on the website.');
    } catch {
      /* the error is already shown in the toast */
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">Blog Posts</h1>
          <p className="mt-1 text-xs text-palm-600 font-medium">The articles shown in the "From the Blog" section of the website. Save to publish.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={addPost} className="flex items-center gap-1.5 rounded-full border border-palm-300 px-4 py-2 text-xs font-bold text-palm-800 hover:bg-palm-50 cursor-pointer">
            <Plus size={14} /> New Post
          </button>
          <button type="button" onClick={save} disabled={saving} className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-50">
            <Save size={14} /> {saving ? 'Saving...' : 'Save Blog'}
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-coral-50 px-3 py-2 text-xs font-semibold text-coral-700">{error}</p>}
      {posts.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-palm-500 shadow-card">No posts. Until you add one, the website shows the built-in sample posts.</p>}

      <div className="space-y-3">
        {posts.map((post, index) => (
          <div key={post.id} className="rounded-3xl border border-palm-200/80 bg-white shadow-card">
            <div className="flex items-center gap-3 p-3 sm:p-4">
              {post.image ? (
                <img src={post.image} alt="" className="h-12 w-16 shrink-0 rounded-xl object-cover bg-palm-50" />
              ) : (
                <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-xl bg-palm-50 text-palm-400"><FileText size={20} /></span>
              )}
              <button type="button" onClick={() => setOpenId(openId === post.id ? null : post.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                <span className="block truncate text-sm font-extrabold text-palm-900">{post.title || 'New post (no title yet)'}</span>
                <span className="block truncate text-[11px] text-palm-500">{post.category} · {post.readTime}</span>
              </button>
              <div className="flex shrink-0 items-center gap-0.5">
                <IconButton label="Move up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUp size={15} /></IconButton>
                <IconButton label="Move down" onClick={() => move(index, 1)} disabled={index === posts.length - 1}><ArrowDown size={15} /></IconButton>
                <IconButton label="Delete post" onClick={() => window.confirm(`Delete "${post.title || 'this post'}"?`) && setPosts(posts.filter((_, i) => i !== index))} danger><Trash2 size={15} /></IconButton>
                <IconButton label="Edit" onClick={() => setOpenId(openId === post.id ? null : post.id)}><ChevronDown size={16} className={cn('transition', openId === post.id && 'rotate-180')} /></IconButton>
              </div>
            </div>
            {openId === post.id && <PostForm post={post} onChange={(patch) => update(index, patch)} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function PostForm({ post, onChange }: { post: BlogPost; onChange: (patch: Partial<BlogPost>) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState('');

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      onChange({ image: await readAndOptimizeImage(file, { maxWidth: 1400, maxHeight: 1000, quality: 0.84 }) });
    } catch {
      setUploadError('Could not read this picture. Please choose a JPG or PNG image.');
    }
  };

  return (
    <div className="grid gap-3 border-t border-palm-100 p-3 sm:grid-cols-2 sm:p-4">
      <Text label="Title" value={post.title} onChange={(title) => onChange({ title })} className="sm:col-span-2" />
      <Text label="Category" value={post.category} onChange={(category) => onChange({ category })} placeholder="e.g. Wellness" />
      <Text label="Reading time" value={post.readTime} onChange={(readTime) => onChange({ readTime })} placeholder="e.g. 4 min read" />
      <div className="sm:col-span-2">
        <span className="text-xs font-bold text-palm-700">Picture</span>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileInput.current?.click()} className="flex items-center gap-1.5 rounded-full border border-palm-300 px-3 py-2 text-xs font-bold text-palm-800 hover:bg-palm-50 cursor-pointer">
            <Upload size={14} /> Upload Picture
          </button>
          <input ref={fileInput} type="file" accept="image/*" onChange={pickImage} className="hidden" />
          <input
            value={post.image.startsWith('data:') ? 'New picture selected (saved with the blog)' : post.image}
            readOnly={post.image.startsWith('data:')}
            onChange={(e) => onChange({ image: e.target.value })}
            placeholder="or paste an image link"
            className="checkout-input flex-1 min-w-[12rem] py-2 text-base sm:text-xs"
          />
        </div>
        {uploadError && <p className="mt-1 text-xs text-coral-700">{uploadError}</p>}
      </div>
      <label className="text-xs font-bold text-palm-700 sm:col-span-2">
        Short summary (shown on the card)
        <textarea rows={2} value={post.excerpt} onChange={(e) => onChange({ excerpt: e.target.value })} className="checkout-input mt-1.5 py-2 text-base sm:text-xs" />
      </label>
      <label className="text-xs font-bold text-palm-700 sm:col-span-2">
        Full article (leave an empty line between paragraphs)
        <textarea
          rows={8}
          value={post.content.join('\n\n')}
          onChange={(e) => onChange({ content: e.target.value.split(/\n\s*\n/) })}
          className="checkout-input mt-1.5 py-2 text-base sm:text-xs"
        />
      </label>
    </div>
  );
}

function Text({ label, value, onChange, placeholder, className }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={cn('text-xs font-bold text-palm-700', className)}>
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="checkout-input mt-1.5 py-2 text-base sm:text-xs" />
    </label>
  );
}

function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn('rounded-full p-2 transition disabled:opacity-30 cursor-pointer', danger ? 'text-coral-600 hover:bg-coral-50' : 'text-palm-600 hover:bg-palm-50')}
    >
      {children}
    </button>
  );
}
