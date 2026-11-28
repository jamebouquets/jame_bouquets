import BlogBannerEditor from "./BlogBannerEditor";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { blogSlug, emptyBlogFields, type BlogFields, type BlogPost } from '../../shared/blog';
import { apiListBlogPosts, apiSaveBlogPost } from '../services/api';
import { uploadImageToCloudinary } from '../services/cloudinary';

const inputClass = 'mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm';
const buttonClass = 'rounded border border-stone-300 px-4 py-2 text-sm font-semibold disabled:opacity-50';
const dateLabel = (value: string) => new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });

export default function BlogEditor() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [fields, setFields] = useState<BlogFields>(emptyBlogFields);
  const [slug, setSlug] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const selected = posts.find(post => post.slug === slug);
  const previewSlug = slug || blogSlug(fields.title);

  useEffect(() => {
    let active = true;
    apiListBlogPosts().then(posts => { if (active) setPosts(posts); })
      .catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function open(post?: BlogPost) {
    setFields(post ?? emptyBlogFields);
    setSlug(post?.slug);
    setError('');
    setNotice('');
    form.current?.scrollIntoView({ block: 'nearest' });
  }

  function update(field: keyof BlogFields, value: string) {
    setFields(current => ({ ...current, [field]: value }));
    setNotice('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const action = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publish = action?.value === 'publish' || (action?.value !== 'draft' && Boolean(selected?.publishedAt));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const post = await apiSaveBlogPost(fields, publish, slug);
      setFields(post);
      setSlug(post.slug);
      setPosts(current => [post, ...current.filter(item => item.slug !== post.slug)]);
      setNotice(publish ? 'Post published.' : selected?.publishedAt ? 'Post moved to draft.' : 'Draft saved.');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const draftButton = <button type="submit" value="draft" disabled={busy || loading} className={buttonClass}>
    {selected?.publishedAt ? 'Unpublish to draft' : 'Save draft'}
  </button>;
  return <section className="space-y-5" aria-label="Blog publishing">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Blog</h2><a className="text-sm text-rose-800 underline" href="/blog">View public blog</a></div>
      <button type="button" className={buttonClass} disabled={busy} onClick={() => open()}>New post</button>
    </div>
    <BlogBannerEditor/>
    <div className="grid gap-5 lg:grid-cols-[minmax(12rem,1fr)_minmax(0,2fr)]">
      <div className="space-y-2">
        {loading && <p role="status" className="text-sm text-stone-500">Loading posts…</p>}
        {posts.map(post => <button key={post.slug} type="button" disabled={busy} onClick={() => open(post)}
          aria-pressed={slug === post.slug} className={`block w-full rounded border p-3 text-left ${slug === post.slug ? 'border-rose-700 bg-rose-50' : 'border-stone-200 bg-white'}`}>
          <span className="block text-sm font-semibold">{post.title}</span>
          <span className="text-xs text-stone-600">{post.publishedAt ? 'Published · ' + dateLabel(post.publishedAt) : 'Draft'}</span>
        </button>)}
      </div>
      <form ref={form} onSubmit={save} className="space-y-4 rounded border border-stone-200 bg-white p-4 sm:p-6">
        <h3 className="font-semibold">{slug ? 'Edit post' : 'New post'}</h3>
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm font-medium">Title
            <input required maxLength={100} className={inputClass} value={fields.title} onChange={e => update('title', e.target.value)} />
          </label>
          {previewSlug && <p className="break-all text-xs text-stone-500">Article URL /blog/{previewSlug}</p>}
          <label className="block text-sm font-medium">Search description
            <textarea maxLength={160} rows={2} className={inputClass} value={fields.description} onChange={e => update('description', e.target.value)} />
            <span className="text-xs font-normal text-stone-500">{fields.description.length}/160 · Summarise what the reader will learn.</span>
          </label>
          <label className="block text-sm font-medium">Article
            <textarea maxLength={25000} rows={11} className={inputClass} value={fields.body} onChange={e => update('body', e.target.value)} />
            <span className="text-xs font-normal text-stone-500">Start a section heading with ## followed by a space. Use a new line for each paragraph.</span>
          </label>
          <label className="block text-sm font-medium">Cover photo (optional)
            <input type="file" accept="image/*" className={inputClass} onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy(true);
              setError('');
              try { update('coverUrl', (await uploadImageToCloudinary(file, 'jame_bouquets_blog')).url); }
              catch (error) { setError((error as Error).message); }
              finally { setBusy(false); }
            }} />
          </label>
          {fields.coverUrl && <div className="space-y-2">
            <img src={fields.coverUrl} alt={fields.coverAlt} className="max-h-28 rounded object-cover" />
            <button type="button" className="text-xs underline" onClick={() => update('coverUrl', '')}>Remove cover</button>
            <label className="block text-sm font-medium">Image description
              <input maxLength={180} className={inputClass} value={fields.coverAlt} onChange={e => update('coverAlt', e.target.value)} />
            </label>
          </div>}
          <label className="block text-sm font-medium">Featured product page (optional)
            <input maxLength={240} className={inputClass} placeholder="/products/bouq-…" value={fields.productPath} onChange={e => update('productPath', e.target.value)} />
            <span className="text-xs font-normal text-stone-500">Paste the part of the product link starting with /products/.</span>
          </label>
        </fieldset>
        {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
        <div className="flex flex-wrap gap-2">
          {!selected?.publishedAt && draftButton}
          <button type="submit" value="publish" disabled={busy || loading} className={buttonClass + ' bg-stone-900 text-white'}>{selected?.publishedAt ? 'Update published post' : 'Publish'}</button>
          {selected?.publishedAt && draftButton}
          {selected?.publishedAt && <a href={'/blog/' + selected.slug} className={buttonClass}>View post</a>}
        </div>
      </form>
    </div>
  </section>;
}
