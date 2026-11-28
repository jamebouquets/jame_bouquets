import { useEffect, useState, type FormEvent } from 'react';
import type { BlogBanner } from '../../shared/blog';
import { apiGetBlogBanner, apiSaveBlogBanner } from '../services/api';
import { uploadImageToCloudinary } from '../services/cloudinary';

const emptyBanner: BlogBanner = { imageUrl: '', alt: '' };

export default function BlogBannerEditor() {
  const [banner, setBanner] = useState(emptyBanner);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    apiGetBlogBanner().then(result => {
      if (active) { setBanner(result); setLoading(false); }
    }).catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      setBanner(await apiSaveBlogBanner(banner));
      setNotice(banner.imageUrl ? 'Banner published.' : 'Banner cleared.');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <details className="rounded border border-stone-200 bg-white p-4">
    <summary className="cursor-pointer text-sm font-medium">Blog banner</summary>
    <form onSubmit={save} className="mt-3 space-y-3">
      <p className="text-xs text-stone-600">Upload a wide sale or announcement image. A 4:1 image fills the available space.</p>
      {banner.imageUrl && <img src={banner.imageUrl} alt={banner.alt} className="aspect-[4/1] w-full max-w-xl bg-stone-50 object-contain" />}
      <fieldset disabled={loading || busy} className="space-y-3">
        <label className="block text-sm">Banner image
          <input className="mt-1 block w-full text-xs" type="file" accept="image/jpeg,image/png,image/webp" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setBusy(true);
            setError('');
            setNotice('');
            try {
              const { url } = await uploadImageToCloudinary(file, 'jame_bouquets_blog');
              setBanner(current => ({ ...current, imageUrl: url }));
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
            }
          }} />
        </label>
        {banner.imageUrl && <label className="block text-sm">Image description
          <input required maxLength={180} value={banner.alt} onChange={event => { setBanner({ ...banner, alt: event.target.value }); setNotice(''); }}
            placeholder="Describe the image and include the sale text" className="mt-1 block w-full rounded border border-stone-300 px-3 py-2" />
        </label>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="rounded bg-stone-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50">Save banner</button>
          {banner.imageUrl && <button type="button" className="rounded border border-stone-300 px-4 py-2 text-xs" onClick={() => {
            setBanner(emptyBanner);
            setNotice('Save banner to apply the removal.');
          }}>Remove image</button>}
        </div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    </form>
  </details>;
}
