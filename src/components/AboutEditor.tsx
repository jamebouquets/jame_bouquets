import { useEffect, useState, type FormEvent } from 'react';
import { ABOUT_LIMITS, type AboutContent } from '../../shared/about';
import { apiGetAbout, apiSaveAbout } from '../services/api';
const fieldClass = 'mt-1 block w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm';
const buttonClass = 'rounded border border-stone-300 px-3 py-2 text-xs disabled:opacity-50';
export default function AboutEditor() {
  const [content, setContent] = useState<AboutContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiGetAbout().then(value => { if (active) setContent(value); })
      .catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  function update(field: Exclude<keyof AboutContent, 'sections'>, value: string) {
    setContent(current => current ? { ...current, [field]: value } : current);
    setNotice('');
  }
  function changeSection(index: number, field: 'heading' | 'body', value: string) {
    setContent(current => current ? { ...current, sections: current.sections.map((section, i) => i === index ? { ...section, [field]: value } : section) } : current);
    setNotice('');
  }
  function moveSection(index: number, direction: number) {
    setContent(current => {
      if (!current || index + direction < 0 || index + direction >= current.sections.length) return current;
      const sections = [...current.sections];
      [sections[index], sections[index + direction]] = [sections[index + direction], sections[index]];
      return { ...current, sections };
    });
    setNotice('');
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content || busy || loading) return;
    setBusy(true); setError(''); setNotice('');
    try { setContent(await apiSaveAbout(content)); setNotice('About Us page published.'); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="max-w-4xl rounded-2xl border border-stone-200 bg-white p-4 sm:p-7 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-medium">About Us page</h2><p className="mt-1 text-xs text-stone-500">Edit your brand story, page content and search details. Save to publish immediately.</p></div>
      <a href="/about" target="_blank" rel="noopener noreferrer" className={buttonClass}>View public page</a>
    </div>
    {loading && <p role="status" className="text-sm">Loading page content…</p>}
    {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    {!loading && !content && <button type="button" className={buttonClass} onClick={()=>setReload(value=>value+1)}>Retry loading</button>}
    {content && <form onSubmit={save} className="space-y-5">
      <fieldset disabled={busy || loading} className="space-y-4">
        <label className="block text-sm">Page heading<input className={fieldClass} required maxLength={ABOUT_LIMITS.heading} value={content.heading} onChange={e=>update('heading',e.target.value)}/></label>
        <label className="block text-sm">Introduction<textarea className={fieldClass} required rows={4} maxLength={ABOUT_LIMITS.intro} value={content.intro} onChange={e=>update('intro',e.target.value)}/></label>
        <div className="space-y-3"><h3 className="font-medium text-sm">Content sections</h3>
          {content.sections.map((section,index)=><div key={index} className="space-y-2 rounded border border-stone-200 p-3">
            <div className="flex flex-wrap items-center gap-2"><span className="mr-auto text-xs text-stone-500">Section {index+1}</span>
              <button type="button" className={buttonClass} disabled={index===0} onClick={()=>moveSection(index,-1)}>Move up</button>
              <button type="button" className={buttonClass} disabled={index===content.sections.length-1} onClick={()=>moveSection(index,1)}>Move down</button>
              <button type="button" className={buttonClass} onClick={()=>{setContent(current=>current?{...current,sections:current.sections.filter((_,i)=>i!==index)}:current);setNotice('');}}>Remove</button>
            </div>
            <label className="block text-sm">Section heading<input className={fieldClass} required maxLength={ABOUT_LIMITS.sectionHeading} value={section.heading} onChange={e=>changeSection(index,'heading',e.target.value)}/></label>
            <label className="block text-sm">Section text<textarea className={fieldClass} required rows={4} maxLength={ABOUT_LIMITS.sectionBody} value={section.body} onChange={e=>changeSection(index,'body',e.target.value)}/></label>
          </div>)}
          <button type="button" className={buttonClass} disabled={content.sections.length>=ABOUT_LIMITS.sections} onClick={()=>{setContent(current=>current?{...current,sections:[...current.sections,{heading:'',body:''}]}:current);setNotice('');}}>+ Add section</button>
        </div>
        <label className="block text-sm">Shop button text<input className={fieldClass} required maxLength={ABOUT_LIMITS.shopLabel} value={content.shopLabel} onChange={e=>update('shopLabel',e.target.value)}/></label>
        <div className="space-y-3 border-t border-stone-200 pt-4">
          <h3 className="text-sm font-medium">Search visibility (SEO)</h3>
          <label className="block text-sm">SEO title ({content.seoTitle.length}/{ABOUT_LIMITS.seoTitle})<input className={fieldClass} required maxLength={ABOUT_LIMITS.seoTitle} value={content.seoTitle} onChange={e=>update('seoTitle',e.target.value)}/></label>
          <label className="block text-sm">Meta description ({content.seoDescription.length}/{ABOUT_LIMITS.seoDescription})<textarea className={fieldClass} required rows={3} maxLength={ABOUT_LIMITS.seoDescription} value={content.seoDescription} onChange={e=>update('seoDescription',e.target.value)}/></label>
        </div>
        <button type="submit" className="rounded bg-stone-900 px-5 py-2.5 text-sm text-white disabled:opacity-50">{busy?'Saving…':'Save and publish'}</button>
      </fieldset>
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
    </form>}
  </section>;
}
